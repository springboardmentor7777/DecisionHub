package com.decisionhub.service;

import com.decisionhub.entity.DecisionBoard;
import com.decisionhub.repository.DecisionBoardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DecisionReminderService {

    private final DecisionBoardRepository boardRepository;
    private final NotificationService notificationService;

    @Scheduled(fixedDelay = 60000)
    @Transactional
    public void sendDeadlineReminders() {

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime next24Hours = now.plusHours(24);

        List<DecisionBoard> boards =
                boardRepository
                        .findAllByDeadlineIsNotNullAndEmailReminderSentFalseAndDeadlineBetween(
        now, next24Hours);

        for (DecisionBoard board : boards) {

            String title = "Decision Deadline Reminder";
            String message = "Your decision board '"
                    + board.getTitle()
                    + "' is due within 24 hours.";

            if (!board.isReminderSent()) {
                notificationService.createInApp(
                        board.getCreatedBy(),
                        title,
                        message,
                        "DECISION_REMINDER"
                );

                board.setReminderSent(true);
            }

            if (!board.isEmailReminderSent()) {
                notificationService.sendEmail(
                        board.getCreatedBy(),
                        title,
                        message
                );

                board.setEmailReminderSent(true);
            }
        }

        boardRepository.saveAll(boards);
    }
}