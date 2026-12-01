package com.example.sentiment.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.example.sentiment.entity.EmailCode;
import com.example.sentiment.mapper.EmailCodeMapper;
import com.example.sentiment.service.MailService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;

/**
 * 邮箱验证码服务：生成、发送、校验、防重放。
 *
 * 规则：
 *   - 6 位数字验证码，5 分钟有效；
 *   - 同一邮箱同一用途 60 秒内不可重复发送（防刷）；
 *   - 校验成功即标记 used=1，不可重复使用（防重放）。
 */
@Service
public class EmailCodeService {

    private static final int CODE_LEN = 6;
    private static final int EXPIRE_MINUTES = 5;
    private static final int RESEND_SECONDS = 60;

    private final SecureRandom random = new SecureRandom();

    @Autowired
    private EmailCodeMapper emailCodeMapper;

    @Autowired
    private MailService mailService;

    /**
     * 生成并发送验证码。返回剩余可重发秒数（0 表示本次已发送）。
     */
    public void send(String email, String purpose) {
        String p = normalizePurpose(purpose);

        // 60 秒发送间隔：查该邮箱该用途最近一条，未满间隔则拒绝
        EmailCode last = emailCodeMapper.selectOne(new QueryWrapper<EmailCode>()
                .eq("email", email)
                .eq("purpose", p)
                .orderByDesc("create_time")
                .last("LIMIT 1"));
        if (last != null && last.getCreateTime() != null) {
            long elapsed = java.time.Duration.between(last.getCreateTime(), LocalDateTime.now()).getSeconds();
            if (elapsed < RESEND_SECONDS) {
                throw new RuntimeException("发送过于频繁，请 " + (RESEND_SECONDS - elapsed) + " 秒后再试");
            }
        }

        String code = String.format("%0" + CODE_LEN + "d", random.nextInt((int) Math.pow(10, CODE_LEN)));

        // 先落库再发信：万一发信失败，库里也留了可查的记录，但这里失败会回滚抛异常，
        // 由调用方（Controller）决定是否提示。发送失败抛异常，不落库。
        mailService.sendCode(email, code, p);

        EmailCode record = new EmailCode();
        record.setEmail(email);
        record.setCode(code);
        record.setPurpose(p);
        record.setExpiredAt(LocalDateTime.now().plusMinutes(EXPIRE_MINUTES));
        record.setUsed(0);
        record.setCreateTime(LocalDateTime.now());
        emailCodeMapper.insert(record);
    }

    /**
     * 校验验证码。成功则标记已用；失败抛业务异常。
     */
    public void verify(String email, String code, String purpose) {
        String p = normalizePurpose(purpose);
        EmailCode record = emailCodeMapper.selectOne(new QueryWrapper<EmailCode>()
                .eq("email", email)
                .eq("purpose", p)
                .eq("code", code)
                .orderByDesc("create_time")
                .last("LIMIT 1"));
        if (record == null) {
            throw new RuntimeException("验证码错误");
        }
        if (record.getUsed() != null && record.getUsed() == 1) {
            throw new RuntimeException("验证码已使用，请重新获取");
        }
        if (record.getExpiredAt() != null && record.getExpiredAt().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("验证码已过期，请重新获取");
        }
        // 标记已用，防重放
        record.setUsed(1);
        emailCodeMapper.updateById(record);
    }

    private String normalizePurpose(String purpose) {
        return "REGISTER".equalsIgnoreCase(purpose) ? "REGISTER" : "LOGIN";
    }
}
