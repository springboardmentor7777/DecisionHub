package com.decisionhub.repository;

import com.decisionhub.entity.DiscussionCommentMention;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface DiscussionCommentMentionRepository extends JpaRepository<DiscussionCommentMention, Long> {

    List<DiscussionCommentMention> findByComment_CommentIdOrderByMentionIdAsc(Long commentId);

    @Query("SELECT m FROM DiscussionCommentMention m " +
           "JOIN FETCH m.mentionedUser u " +
           "LEFT JOIN FETCH u.role " +
           "WHERE m.comment.commentId IN :commentIds " +
           "ORDER BY m.mentionId ASC")
    List<DiscussionCommentMention> findWithUserByCommentIds(@Param("commentIds") Collection<Long> commentIds);

    void deleteByComment_CommentId(Long commentId);

    void deleteByComment_CommentIdAndMentionedUser_UserIdIn(Long commentId, Collection<Long> userIds);
}
