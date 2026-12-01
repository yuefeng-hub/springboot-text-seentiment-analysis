package com.example.sentiment.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 用户实体
 */
@Data
@TableName("sys_user")
public class SysUser {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String username;

    /** BCrypt 加密后的密码 */
    private String password;

    private String nickname;

    /** 邮箱（登录凭据之一，注册时核验） */
    private String email;

    private String avatar;

    /** USER / ADMIN */
    private String role;

    private LocalDateTime createTime;

    @TableLogic
    private Integer deleted;
}
