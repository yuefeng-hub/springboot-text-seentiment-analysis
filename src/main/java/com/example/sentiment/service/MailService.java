package com.example.sentiment.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * 邮件发送服务：发送邮箱验证码。
 *
 * ⚠️ SMTP 凭据一律走环境变量（MAIL_USERNAME / MAIL_PASSWORD），不落库、不写死。
 * 未配置时 sendCode 走「降级日志」分支：验证码只打到日志，不真正发信，
 * 保证本地开发没配邮箱也能把登录链路跑通（测试时从日志取验证码）。
 */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String from;

    /**
     * 启动时检查一次 SMTP 配置：没配就大声说清楚——
     * 否则验证码会静默走降级（只打日志），生产环境里用户永远收不到邮件，
     * 而运维端只在发码那一刻才看到一条 WARN，容易被忽略。
     */
    @javax.annotation.PostConstruct
    void warnIfUnconfigured() {
        if (mailSender == null || !StringUtils.hasText(from)) {
            log.warn("============================================================");
            log.warn("[SMTP 未配置] 邮箱验证码走降级模式：只写日志、不真正发信。");
            log.warn("  要启用真实发信，请设置环境变量 MAIL_HOST / MAIL_USERNAME / MAIL_PASSWORD");
            log.warn("  （或写到不入库的 application-local.yml，模板见 application-local.yml.example）");
            log.warn("============================================================");
        }
    }

    /**
     * 发送验证码邮件。返回是否真正发出了（未配置 SMTP 时返回 false）。
     */
    public boolean sendCode(String to, String code, String purpose) {
        String title = "REGISTER".equalsIgnoreCase(purpose)
                ? "【在线文本情感分析系统】注册验证码"
                : "【在线文本情感分析系统】登录验证码";
        String action = "REGISTER".equalsIgnoreCase(purpose) ? "注册" : "登录";
        String body = "您好：\n\n"
                + "您的" + action + "验证码是： " + code + " （5 分钟内有效）\n\n"
                + "如非本人操作，请忽略本邮件。\n"
                + "—— 在线文本情感分析系统";

        // 未配置 SMTP：降级到日志（开发环境用）
        if (mailSender == null || !StringUtils.hasText(from)) {
            log.warn("[邮箱验证码·降级] 未配置 SMTP，验证码不实际发送。"
                    + "to={} purpose={} code={}", to, purpose, code);
            return false;
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(to);
            message.setSubject(title);
            message.setText(body);
            mailSender.send(message);
            log.info("验证码邮件已发送：to={} purpose={}", to, purpose);
            return true;
        } catch (Exception e) {
            log.error("验证码邮件发送失败：to={} purpose={} 原因={}", to, purpose, e.getMessage());
            throw new RuntimeException("邮件发送失败，请稍后重试或检查邮箱配置");
        }
    }
}
