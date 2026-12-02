package com.decisionhub.repository;

import com.decisionhub.entity.OptionRating;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OptionRatingRepository extends JpaRepository<OptionRating, Long> {
    List<OptionRating> findAllByCriterion_Board_Id(Long boardId);
    Optional<OptionRating> findByOption_IdAndCriterion_Id(Long optionId, Long criterionId);
    void deleteAllByCriterion_Id(Long criterionId);
    void deleteAllByOption_Id(Long optionId);
    void deleteAllByCriterion_Board_Id(Long boardId);
}
