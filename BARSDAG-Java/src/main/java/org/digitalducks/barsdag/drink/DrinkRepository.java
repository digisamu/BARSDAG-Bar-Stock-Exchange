package org.digitalducks.barsdag.drink;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface DrinkRepository extends JpaRepository<Drink, Long> {

    List<Drink> findByActiveOrderByNameAsc(boolean active);

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);

    /**
     * Every price change goes through this lock (in id order), so two tills selling at the
     * same moment, or a sale and the periodic adjustment, never overwrite each other's prices.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Drink d where d.active = true order by d.id")
    List<Drink> lockActive();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Drink d where d.id = :id")
    Optional<Drink> lockById(Long id);
}
