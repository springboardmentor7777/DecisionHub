
package com.decisionhub.repository;

import com.decisionhub.entity.DeviceToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeviceTokenRepository extends JpaRepository<DeviceToken, Long> {

    List<DeviceToken> findAllByUser_Email(String email);

    Optional<DeviceToken> findByToken(String token);

    void deleteByTokenAndUser_Email(String token, String email);

    void deleteAllByUser_Email(String email);
}
