package com.example.sentiment.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 邮箱验证码实体
 */
@Data
@TableName("email_code")
public class EmailCode {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String email;

    private String code;

    /** 用途：LOGIN 登录 / REGISTER 注册 */
    private String purpose;

    private LocalDateTime expiredAt;

    /** 是否已用：0 否 1 是 */
    private Integer used;

    private LocalDateTime createTime;
}
