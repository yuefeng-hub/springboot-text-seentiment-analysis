package com.example.sentiment.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 接口文档配置
 *
 * 访问：http://localhost:8080/swagger-ui.html
 *
 * 这里做了两件事：
 * 1. 填上文档标题 / 版本，避免默认那行 "OpenAPI definition"
 * 2. 注册 Bearer 鉴权 —— 不带这一步，每个接口试调都会被 AuthInterceptor 挡成 401，
 *    文档就只剩"看"的价值。右上角 Authorize 填一次 token，之后所有接口都能直接点。
 *
 * 注意 token 要**去掉 "Bearer " 前缀**只填后半段（Swagger 会自动加）。
 *
 * 生产环境由 application-prod.yml 关掉文档（springdoc.api-docs.enabled=false），
 * 不把完整的接口清单暴露在公网。
 */
@Configuration
public class OpenApiConfig {

    private static final String SECURITY_SCHEME = "bearerAuth";

    @Bean
    public OpenAPI sentimentOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("文本情感分析系统 API")
                        .description("基于词典法的中文情感分析。登录后把 token 填进右上角 Authorize 即可试调。")
                        .version("1.0.0"))
                .addSecurityItem(new SecurityRequirement().addList(SECURITY_SCHEME))
                .components(new Components().addSecuritySchemes(SECURITY_SCHEME,
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("登录接口返回的 token，不用带 Bearer 前缀")));
    }
}
