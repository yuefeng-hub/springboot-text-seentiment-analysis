package com.example.sentiment.service;

import com.example.sentiment.engine.SentimentAnalyzer;
import com.example.sentiment.entity.SentimentRecord;
import com.example.sentiment.mapper.SentimentRecordMapper;
import com.example.sentiment.service.impl.RecordServiceImpl;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

/**
 * 记录归属校验（越权）测试
 *
 * <p>鉴权拦截器只保证「请求带了合法 token」，不保证「这个 token 能操作这条记录」。
 * 真正挡住越权的是 service 层的 user_id 比对：所有按 id 操作记录的方法，
 * 都必须先确认记录属于当前用户，否则任意登录用户改个 URL 里的 id 就能删别人的数据。</p>
 *
 * <p>这些用例的价值不在于「跑一遍现在是绿的」，而在于**以后有人重写这几个方法时，
 * 忘记带 user_id 会立刻变红**。之前这类保证只存在于「我看过代码」里。</p>
 *
 * <p>用 Mockito 打桩 mapper，不连数据库、不起 Spring 上下文。</p>
 */
@ExtendWith(MockitoExtension.class)
class RecordOwnershipTest {

    private static final Long OWNER = 1L;
    private static final Long INTRUDER = 2L;
    private static final Long RECORD_ID = 10L;

    @Mock
    private SentimentRecordMapper recordMapper;

    @Mock
    private SentimentAnalyzer sentimentAnalyzer;

    @InjectMocks
    private RecordServiceImpl recordService;

    private void givenRecordOwnedBy(Long ownerId) {
        SentimentRecord record = new SentimentRecord();
        record.setId(RECORD_ID);
        record.setUserId(ownerId);
        record.setContent("test");
        when(recordMapper.selectById(RECORD_ID)).thenReturn(record);
    }

    // ------------------------------------------------------------------
    // 越权：必须返回失败，而且**不能发出任何写操作**
    // ------------------------------------------------------------------

    @Test
    @DisplayName("删别人的记录 → 失败，且除了一次查询外没有任何数据库交互")
    void cannotDeleteOthersRecord() {
        givenRecordOwnedBy(OWNER);

        assertFalse(recordService.delete(INTRUDER, RECORD_ID));

        // 只允许那一次 selectById；一旦有人改成 deleteById 直接删，这里立刻红
        verify(recordMapper, times(1)).selectById(RECORD_ID);
        verifyNoMoreInteractions(recordMapper);
    }

    @Test
    @DisplayName("复核别人的记录 → 失败，不落库")
    void cannotReviewOthersRecord() {
        givenRecordOwnedBy(OWNER);

        assertFalse(recordService.review(INTRUDER, RECORD_ID, 1));

        verify(recordMapper, times(1)).selectById(RECORD_ID);
        verifyNoMoreInteractions(recordMapper);
    }

    @Test
    @DisplayName("取消复核别人的记录 → 失败，不落库")
    void cannotCancelOthersReview() {
        givenRecordOwnedBy(OWNER);

        assertFalse(recordService.cancelReview(INTRUDER, RECORD_ID));

        verify(recordMapper, times(1)).selectById(RECORD_ID);
        verifyNoMoreInteractions(recordMapper);
    }

    @Test
    @DisplayName("重算别人的记录 → 返回 null，且不调用分析引擎")
    void cannotReanalyzeOthersRecord() {
        givenRecordOwnedBy(OWNER);

        assertNull(recordService.reanalyze(INTRUDER, RECORD_ID));

        verify(recordMapper, times(1)).selectById(RECORD_ID);
        verifyNoMoreInteractions(recordMapper);
        // 引擎连跑都不该跑：跑一次就说明越权已经发生了
        verify(sentimentAnalyzer, never()).analyze(any());
    }

    // ------------------------------------------------------------------
    // 对照组：这些必须放行，否则上面的用例可能只是"什么都拦"
    // ------------------------------------------------------------------

    @Test
    @DisplayName("删自己的记录 → 放行（证明上面不是因为全拦才通过）")
    void canDeleteOwnRecord() {
        givenRecordOwnedBy(OWNER);
        when(recordMapper.deleteById(any(java.io.Serializable.class))).thenReturn(1);

        assertTrue(recordService.delete(OWNER, RECORD_ID));
    }

    @Test
    @DisplayName("复核自己的记录 → 放行")
    void canReviewOwnRecord() {
        givenRecordOwnedBy(OWNER);
        when(recordMapper.update(any(), any())).thenReturn(1);

        assertTrue(recordService.review(OWNER, RECORD_ID, 1));
    }

    @Test
    @DisplayName("记录不存在 → 失败，且不抛异常")
    void missingRecordFailsGracefully() {
        when(recordMapper.selectById(RECORD_ID)).thenReturn(null);

        assertFalse(recordService.delete(OWNER, RECORD_ID));
        assertFalse(recordService.review(OWNER, RECORD_ID, 1));
        assertNull(recordService.reanalyze(OWNER, RECORD_ID));
    }

    @Test
    @DisplayName("userId 为 null（理论上被拦截器挡住）也不能放行")
    void nullUserFailsClosed() {
        givenRecordOwnedBy(OWNER);

        assertFalse(recordService.delete(null, RECORD_ID));
    }
}
