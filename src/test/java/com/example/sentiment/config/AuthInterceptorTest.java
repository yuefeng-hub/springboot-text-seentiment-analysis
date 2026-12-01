package com.example.sentiment.config;

import com.example.sentiment.util.JwtUtil;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 登录拦截器鉴权测试
 *
 * 用 MockHttpServletRequest / MockHttpServletResponse 直接驱动拦截器，
 * 不起 Spring 上下文、不连数据库 —— 10 个用例跑完不到 1 秒。
 *
 * 覆盖的是"鉴权这条线"最容易出事的地方：
 * 没带 token、格式错、签名被改、过期、跨用户越权（userId 必须来自 token 而不是请求参数）、
 * 以及浏览器跨域预检必须放行（否则前端所有跨域请求都会 401）。
 */
class AuthInterceptorTest {

    private static final String SECRET = "unit-test-secret-key-must-be-at-least-32-bytes-long";

    private AuthInterceptor interceptor;
    private JwtUtil jwtUtil;

    @BeforeEach
    void setUp() {
        jwtUtil = new JwtUtil();
        ReflectionTestUtils.setField(jwtUtil, "secret", SECRET);
        ReflectionTestUtils.setField(jwtUtil, "expireHours", 24L);

        interceptor = new AuthInterceptor();
        ReflectionTestUtils.setField(interceptor, "jwtUtil", jwtUtil);
    }

    @Test
    @DisplayName("不带 Authorization 头 → 401")
    void noHeader() throws Exception {
        MockHttpServletResponse response = run(new MockHttpServletRequest("GET", "/api/record/page"));
        assertUnauthorized(response);
    }

    @Test
    @DisplayName("Authorization 为空串 / 只有 Bearer 前缀 → 401")
    void blankToken() throws Exception {
        for (String value : new String[]{"", "   ", "Bearer ", "Bearer    "}) {
            MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/record/page");
            request.addHeader("Authorization", value);
            assertUnauthorized(run(request));
        }
    }

    @Test
    @DisplayName("token 是乱码 → 401")
    void malformedToken() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/record/page");
        request.addHeader("Authorization", "Bearer not-a-jwt-at-all");
        assertUnauthorized(run(request));
    }

    @Test
    @DisplayName("token 签名被换掉 → 401")
    void forgedSignature() throws Exception {
        String valid = jwtUtil.createToken(1L, "alice");
        // 改掉签名段的最后一个字符
        String forged = valid.substring(0, valid.length() - 2) + "XY";

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/record/page");
        request.addHeader("Authorization", "Bearer " + forged);
        assertUnauthorized(run(request));
    }

    @Test
    @DisplayName("token 已过期 → 401")
    void expiredToken() throws Exception {
        SecretKey key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        String expired = Jwts.builder()
                .setSubject("7")
                .claim("username", "bob")
                .setIssuedAt(new Date(System.currentTimeMillis() - 7200_000L))
                .setExpiration(new Date(System.currentTimeMillis() - 3600_000L))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/record/page");
        request.addHeader("Authorization", "Bearer " + expired);
        assertUnauthorized(run(request));
    }

    @Test
    @DisplayName("有效 token → 放行，且 userId 来自 token 而不是请求参数")
    void validTokenInjectsUserId() throws Exception {
        String token = jwtUtil.createToken(42L, "alice");

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/record/page");
        request.addHeader("Authorization", "Bearer " + token);
        // 故意塞一个伪造的 userId 参数：拦截器必须以 token 为准，不能被它覆盖
        request.setParameter("userId", "999");

        MockHttpServletResponse response = new MockHttpServletResponse();
        boolean pass = interceptor.preHandle(request, response, new Object());

        assertTrue(pass, "有效 token 应放行");
        assertEquals(200, response.getStatus(), "有效 token 不应改写状态码");
        assertEquals(42L, request.getAttribute("userId"), "userId 必须取自 token subject");
        assertEquals("alice", request.getAttribute("username"));
    }

    @Test
    @DisplayName("不带 Bearer 前缀但 token 有效 → 也放行（兼容部分客户端）")
    void rawTokenWithoutBearerPrefix() throws Exception {
        String token = jwtUtil.createToken(7L, "bob");
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/record/page");
        request.addHeader("Authorization", token);

        assertTrue(interceptor.preHandle(request, new MockHttpServletResponse(), new Object()));
        assertEquals(7L, request.getAttribute("userId"));
    }

    @Test
    @DisplayName("OPTIONS 预检请求直接放行，不校验 token")
    void optionsPreflightPasses() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("OPTIONS", "/api/record/page");
        MockHttpServletResponse response = new MockHttpServletResponse();

        assertTrue(interceptor.preHandle(request, response, new Object()));
        assertNull(request.getAttribute("userId"), "预检不该注入 userId");
    }

    @Test
    @DisplayName("401 响应体是统一结构，前端 request.js 能直接读 message")
    void unauthorizedBodyShape() throws Exception {
        MockHttpServletResponse response = run(new MockHttpServletRequest("GET", "/api/stats/overview"));
        String body = response.getContentAsString(StandardCharsets.UTF_8);

        assertTrue(body.contains("\"code\":401"), "响应体缺少 code:401 → " + body);
        assertTrue(body.contains("未登录"), "响应体缺少提示文案 → " + body);
        assertTrue(response.getContentType() != null
                && response.getContentType().startsWith("application/json"), "Content-Type 必须是 JSON");
    }

    // ------------------------------------------------------------------

    private MockHttpServletResponse run(MockHttpServletRequest request) throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        boolean pass = interceptor.preHandle(request, response, new Object());
        assertFalse(pass, "该场景不应放行");
        return response;
    }

    private void assertUnauthorized(MockHttpServletResponse response) {
        assertEquals(401, response.getStatus(), "应返回 401");
    }
}
