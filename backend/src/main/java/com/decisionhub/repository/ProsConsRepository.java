package com.decisionhub.repository;
import com.decisionhub.entity.ProsCons;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface ProsConsRepository extends JpaRepository<ProsCons, UUID> {}