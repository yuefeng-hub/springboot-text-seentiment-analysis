package com.example.sentiment.controller;

import com.example.sentiment.common.Result;
import com.example.sentiment.dto.EmailLoginDTO;
import com.example.sentiment.dto.LoginDTO;
import com.example.sentiment.dto.RegisterDTO;
import com.example.sentiment.dto.SendCodeDTO;
import com.example.sentiment.service.UserService;
import com.example.sentiment.service.impl.EmailCodeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.RestController;

import javax.validation.Valid;
import java.util.Map;

/**
 * 认证接口：注册 / 登录 / 邮箱验证码
 */
@Tag(name = "登录注册", description = "注册、登录、邮箱验证码")
@RestController
@RequestMapping("/api/auth")
@Validated
public class AuthController {

    @Autowired
    private UserService userService;

    @Autowired
    private EmailCodeService emailCodeService;

    /**
     * 注册与登录是公开接口（WebConfig 里已 excludePathPatterns）。
     * ⚠️ 必须标 @SecurityRequirements（空注解）：
     *    OpenApiConfig 里设的是**全局** bearer 鉴权，不加这个标注，
     *    Swagger UI 会给登录接口也画上锁，试调时还得先有 token 才能登录 —— 鸡生蛋。
     */
    @Operation(summary = "注册")
    @SecurityRequirements
    @PostMapping("/register")
    public Result<Map<String, Object>> register(@Valid @RequestBody RegisterDTO dto) {
        return Result.ok(userService.register(dto));
    }

    @Operation(summary = "登录，返回 token")
    @SecurityRequirements
    @PostMapping("/login")
    public Result<Map<String, Object>> login(@Valid @RequestBody LoginDTO dto) {
        return Result.ok(userService.login(dto));
    }

    @Operation(summary = "邮箱验证码登录，返回 token")
    @SecurityRequirements
    @PostMapping("/email/login")
    public Result<Map<String, Object>> emailLogin(@Valid @RequestBody EmailLoginDTO dto) {
        return Result.ok(userService.emailLogin(dto));
    }

    @Operation(summary = "发送邮箱验证码（登录 / 注册）")
    @SecurityRequirements
    @PostMapping("/email/code")
    public Result<Void> sendCode(@Valid @RequestBody SendCodeDTO dto) {
        emailCodeService.send(dto.getEmail(), dto.getPurpose());
        return Result.ok();
    }
}
