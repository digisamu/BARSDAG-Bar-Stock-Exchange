package org.digitalducks.barsdag.drink;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface MarketStateRepository extends JpaRepository<MarketState, Long> {

    /** Taken before the drink locks, so a manual and an automatic close never run at the same time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from MarketState s where s.id = 1")
    Optional<MarketState> lock();
}
