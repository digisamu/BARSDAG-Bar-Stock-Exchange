package org.digitalducks.barsdag.market;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PriceTickRepository extends JpaRepository<PriceTick, Long> {

    /** Every price change after {@code since}, oldest first, skipping the ones a client already has. */
    List<PriceTick> findByRecordedAtAfterAndIdGreaterThanOrderByIdAsc(LocalDateTime since, long afterId);

    Optional<PriceTick> findFirstByDrinkIdAndRecordedAtAfterOrderByIdAsc(Long drinkId, LocalDateTime since);

    /** Each drink's last price at or before a moment. */
    @Query("""
            select t from PriceTick t
            where t.id in (select max(t2.id) from PriceTick t2 where t2.recordedAt <= :moment group by t2.drinkId)""")
    List<PriceTick> lastPricesAt(LocalDateTime moment);

    @Query("""
            select new org.digitalducks.barsdag.market.PriceRange(t.drinkId, min(t.price), max(t.price))
            from PriceTick t
            where t.recordedAt > :since
            group by t.drinkId""")
    List<PriceRange> rangesSince(LocalDateTime since);

    @Query("select coalesce(max(t.id), 0) from PriceTick t")
    long lastId();

    @Modifying
    @Query("delete from PriceTick t where t.recordedAt < :cutoff")
    int deleteRecordedBefore(LocalDateTime cutoff);
}
