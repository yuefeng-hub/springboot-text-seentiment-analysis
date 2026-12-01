package com.example.sentiment.controller;

import com.example.sentiment.common.Result;
import com.example.sentiment.dto.DictDTO;
import com.example.sentiment.entity.SentimentDict;
import com.example.sentiment.entity.SysUser;
import com.example.sentiment.mapper.UserMapper;
import com.example.sentiment.service.DictService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.RestController;

import javax.validation.Valid;
import java.util.List;
import java.util.Map;

/**
 * 情感词典管理接口
 *
 * ⚠️ 写操作一律校验角色：前端藏了菜单挡不住直接调接口。
 * 之前这里确实没有任何校验，任何登录用户都能增删词典。
 * 读接口（list / builtin）只要登录即可，词典内容本身不算敏感。
 */
@Tag(name = "情感词典", description = "修典司：内置词只读、自定义词增删改、引擎自检")
@RestController
@RequestMapping("/api/dict")
public class DictController {

    @Autowired
    private DictService dictService;

    @Autowired
    private UserMapper userMapper;

    @GetMapping("/list")
    public Result<List<SentimentDict>> list() {
        return Result.ok(dictService.listAll());
    }

    /** 内置词库（只读）：界面上要能看到引擎到底自带多少词 */
    @GetMapping("/builtin")
    public Result<List<Map<String, Object>>> builtin() {
        return Result.ok(dictService.listBuiltin());
    }

    @PostMapping("/add")
    public Result<Void> add(@RequestAttribute("userId") Long userId, @Valid @RequestBody DictDTO dto) {
        if (!isAdmin(userId)) {
            return Result.fail(403, "仅管理员可维护词典");
        }
        dictService.add(dto);
        return Result.ok();
    }

    @PutMapping("/update")
    public Result<Void> update(@RequestAttribute("userId") Long userId, @Valid @RequestBody DictDTO dto) {
        if (!isAdmin(userId)) {
            return Result.fail(403, "仅管理员可维护词典");
        }
        dictService.update(dto);
        return Result.ok();
    }

    @DeleteMapping("/delete/{id}")
    public Result<Void> delete(@RequestAttribute("userId") Long userId, @PathVariable Long id) {
        if (!isAdmin(userId)) {
            return Result.fail(403, "仅管理员可维护词典");
        }
        dictService.delete(id);
        return Result.ok();
    }

    /** 每次写操作查一次库：token 里没带 role，旧 token 也能继续用，不必强制重登 */
    private boolean isAdmin(Long userId) {
        if (userId == null) {
            return false;
        }
        SysUser user = userMapper.selectById(userId);
        return user != null && "ADMIN".equalsIgnoreCase(user.getRole());
    }
}
