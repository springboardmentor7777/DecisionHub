package com.decisionhub.repository;

import com.decisionhub.entity.UserDeviceToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserDeviceTokenRepository extends JpaRepository<UserDeviceToken, Long> {

    List<UserDeviceToken> findByUser_UserIdAndIsActiveTrueOrderByCreatedAtDesc(Long userId);

    List<UserDeviceToken> findByUser_EmailIgnoreCaseAndIsActiveTrueOrderByCreatedAtDesc(String email);

    Optional<UserDeviceToken> findByFcmToken(String fcmToken);
}
