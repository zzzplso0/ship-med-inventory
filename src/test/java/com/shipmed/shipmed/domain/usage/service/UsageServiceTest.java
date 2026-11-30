package com.shipmed.shipmed.domain.usage.service;

import com.shipmed.shipmed.domain.medication.entity.Medication;
import com.shipmed.shipmed.domain.medication.exception.MedicationNotFoundException;
import com.shipmed.shipmed.domain.medication.repository.MedicationRepository;
import com.shipmed.shipmed.domain.ship.entity.Ship;
import com.shipmed.shipmed.domain.ship.exception.ShipNotFoundException;
import com.shipmed.shipmed.domain.ship.repository.ShipRepository;
import com.shipmed.shipmed.domain.stock.entity.LotStatus;
import com.shipmed.shipmed.domain.stock.entity.StockLot;
import com.shipmed.shipmed.domain.stock.repository.StockLotRepository;
import com.shipmed.shipmed.domain.usage.dto.UsageMapperImpl;
import com.shipmed.shipmed.domain.usage.dto.request.UsageCancelRequest;
import com.shipmed.shipmed.domain.usage.dto.request.UsageCreateRequest;
import com.shipmed.shipmed.domain.usage.dto.request.UsageCursor;
import com.shipmed.shipmed.domain.usage.dto.request.UsageHistoryQuery;
import com.shipmed.shipmed.domain.usage.dto.response.AllocationDto;
import com.shipmed.shipmed.domain.usage.dto.response.UsageCancelDto;
import com.shipmed.shipmed.domain.usage.dto.response.UsageHistoryDto;
import com.shipmed.shipmed.domain.usage.dto.response.UsageHistoryRow;
import com.shipmed.shipmed.domain.usage.dto.response.UsageResult;
import com.shipmed.shipmed.domain.usage.entity.RecordStatus;
import com.shipmed.shipmed.domain.usage.entity.UsageLotAllocation;
import com.shipmed.shipmed.domain.usage.entity.UsageRecord;
import com.shipmed.shipmed.domain.usage.exception.UsageIdempotencyKeyReusedException;
import com.shipmed.shipmed.domain.usage.exception.UsageInsufficientStockException;
import com.shipmed.shipmed.domain.usage.exception.UsageNotFoundException;
import com.shipmed.shipmed.domain.usage.repository.UsageHistoryQueryMapper;
import com.shipmed.shipmed.domain.usage.repository.UsageLotAllocationRepository;
import com.shipmed.shipmed.domain.usage.repository.UsageRecordRepository;
import com.shipmed.shipmed.domain.user.entity.Role;
import com.shipmed.shipmed.domain.user.entity.User;
import com.shipmed.shipmed.domain.user.repository.UserRepository;
import com.shipmed.shipmed.global.exception.BusinessException;
import com.shipmed.shipmed.global.exception.ErrorCode;
import com.shipmed.shipmed.global.request.CursorCodec;
import com.shipmed.shipmed.global.response.CursorResponse;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static com.shipmed.shipmed.FixedClockConfiguration.FIXED_CLOCK;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class UsageServiceTest {

	private static final Long SHIP_ID = 1L;
	private static final Long MEDICATION_ID = 2L;
	private static final Long USER_ID = 3L;
	private static final Long EXISTING_USAGE_ID = 100L;
	private static final String KEY = "key-1";
	private static final LocalDate TODAY = LocalDate.parse("2026-07-22");
	private static final Instant NOW = Instant.parse("2026-07-22T00:00:00Z");

	@Mock
	private MedicationRepository medicationRepository;

	@Mock
	private StockLotRepository stockLotRepository;

	@Mock
	private UsageRecordRepository usageRecordRepository;

	@Mock
	private UsageLotAllocationRepository usageLotAllocationRepository;

	@Mock
	private ShipRepository shipRepository;

	@Mock
	private UserRepository userRepository;

	@Mock
	private UsageHistoryQueryMapper usageHistoryQueryMapper;

	private UsageService usageService;
	private Ship ship;
	private Medication medication;

	@BeforeEach
	void setUp() {
		UsageMapperImpl usageMapper = new UsageMapperImpl();
		UsageProcessor usageProcessor = new UsageProcessor(
				medicationRepository, stockLotRepository, usageRecordRepository, usageLotAllocationRepository,
				shipRepository, userRepository, FIXED_CLOCK, usageMapper);
		usageService = new UsageServiceImpl(
				usageProcessor, usageRecordRepository, usageLotAllocationRepository, userRepository,
				stockLotRepository, shipRepository, FIXED_CLOCK, usageMapper, usageHistoryQueryMapper);

		ship = new Ship("선박");
		ReflectionTestUtils.setField(ship, "id", SHIP_ID);
		medication = new Medication("아스피린", null, "정");
		ReflectionTestUtils.setField(medication, "id", MEDICATION_ID);
	}

	@Nested
	@DisplayName("사용 기록")
	class Create {

		@Test
		@DisplayName("유효기한이 빠른 로트부터 차감하고 로트별 분배를 남긴다")
		void givenTwoLots_whenUse40_thenDeductsEarliestExpiryFirst() {
			StockLot lotA = lot(10L, 100, "2027-01-31", "2026-03-01T00:00:00Z");
			StockLot lotB = lot(11L, 30, "2026-08-31", "2026-03-01T00:00:00Z");
			givenMedication();
			givenLockedLots(lotA, lotB);

			UsageResult result = create(40);

			assertThat(result.created()).isTrue();
			assertThat(result.usageDto().allocations())
					.containsExactly(new AllocationDto(11L, 30), new AllocationDto(10L, 10));
			assertThat(lotB.getRemainingQuantity()).isZero();
			assertThat(lotA.getRemainingQuantity()).isEqualTo(90);
		}

		@Test
		@DisplayName("유효기한이 같으면 id가 아니라 입고 시각이 빠른 로트부터 차감한다")
		void givenSameExpiry_whenUse_thenDeductsEarliestReceivedFirst() {
			// 잠금 쿼리는 id 순으로 돌려주므로, 입고가 늦은 Q의 id를 더 작게 둔다.
			StockLot lotQ = lot(20L, 20, "2026-08-01", "2026-05-01T00:00:00Z");
			StockLot lotP = lot(21L, 20, "2026-08-01", "2026-03-01T00:00:00Z");
			givenMedication();
			givenLockedLots(lotQ, lotP);

			UsageResult result = create(10);

			assertThat(result.usageDto().allocations()).containsExactly(new AllocationDto(21L, 10));
		}

		@Test
		@DisplayName("가용 재고가 부족하면 INSUFFICIENT_STOCK이고 차감·저장하지 않는다")
		void givenInsufficientStock_whenUse_thenThrowsAndKeepsLots() {
			StockLot lot = lot(10L, 3, "2027-01-31", "2026-03-01T00:00:00Z");
			givenMedication();
			givenLockedLots(lot);

			assertThatThrownBy(() -> create(5)).isInstanceOf(UsageInsufficientStockException.class);

			assertThat(lot.getRemainingQuantity()).isEqualTo(3);
			verify(usageRecordRepository, never()).saveAndFlush(any(UsageRecord.class));
		}

		@Test
		@DisplayName("같은 키로 처리한 요청이 있으면 잠그지 않고 기존 결과를 돌려준다")
		void givenSameKeyUsed_whenUse_thenReturnsExistingWithoutLock() {
			givenMedication();
			given(usageRecordRepository.findByUserIdAndIdempotencyKey(USER_ID, KEY))
					.willReturn(Optional.of(existingUsage(40)));

			UsageResult result = create(40);

			assertThat(result.created()).isFalse();
			assertThat(result.usageDto().usageId()).isEqualTo(EXISTING_USAGE_ID);
			verify(stockLotRepository, never()).findAvailableForUpdate(any(), any(), any(), any());
		}

		@SuppressWarnings(value = "unchecked")
		@Test
		@DisplayName("잠금을 기다리는 동안 같은 키 요청이 커밋됐으면 차감하지 않고 기존 결과를 돌려준다")
		void givenSameKeyCommittedWhileLocking_whenUse_thenReturnsExisting() {
			StockLot lot = lot(10L, 100, "2027-01-31", "2026-03-01T00:00:00Z");
			givenMedication();
			givenLockedLots(lot);
			given(usageRecordRepository.findByUserIdAndIdempotencyKey(USER_ID, KEY))
					.willReturn(Optional.empty(), Optional.of(existingUsage(40)));

			UsageResult result = create(40);

			assertThat(result.created()).isFalse();
			assertThat(lot.getRemainingQuantity()).isEqualTo(100);
			verify(usageRecordRepository, never()).saveAndFlush(any(UsageRecord.class));
		}

		@Test
		@DisplayName("같은 키로 수량이 다른 요청이면 IDEMPOTENCY_KEY_REUSED")
		void givenSameKeyWithOtherQuantity_whenUse_thenThrowsKeyReused() {
			givenMedication();
			given(usageRecordRepository.findByUserIdAndIdempotencyKey(USER_ID, KEY))
					.willReturn(Optional.of(existingUsage(40)));

			assertThatThrownBy(() -> create(30)).isInstanceOf(UsageIdempotencyKeyReusedException.class);
		}

		@Test
		@DisplayName("없는 약품이면 멱등 판정 전에 MEDICATION_NOT_FOUND")
		void givenMissingMedication_whenUse_thenThrowsBeforeIdempotencyCheck() {
			given(medicationRepository.findById(MEDICATION_ID)).willReturn(Optional.empty());

			assertThatThrownBy(() -> create(40)).isInstanceOf(MedicationNotFoundException.class);

			verify(usageRecordRepository, never()).findByUserIdAndIdempotencyKey(any(), any());
		}

		@SuppressWarnings(value = "unchecked")
		@Test
		@DisplayName("uq_usage_idempotency 위반이면 다시 조회해 기존 결과를 돌려준다")
		void givenIdempotencyViolation_whenUse_thenReplays() {
			givenMedication();
			givenLockedLots(lot(10L, 100, "2027-01-31", "2026-03-01T00:00:00Z"));
			given(usageRecordRepository.findByUserIdAndIdempotencyKey(USER_ID, KEY))
					.willReturn(Optional.empty(), Optional.empty(), Optional.of(existingUsage(40)));
			given(usageRecordRepository.saveAndFlush(any(UsageRecord.class)))
					.willThrow(violation("uq_usage_idempotency"));

			UsageResult result = create(40);

			assertThat(result.created()).isFalse();
			assertThat(result.usageDto().usageId()).isEqualTo(EXISTING_USAGE_ID);
		}

		@Test
		@DisplayName("uq_usage_idempotency 외의 제약 위반은 그대로 던진다")
		void givenOtherConstraintViolation_whenUse_thenRethrows() {
			givenMedication();
			givenLockedLots(lot(10L, 100, "2027-01-31", "2026-03-01T00:00:00Z"));
			DataIntegrityViolationException violation = violation("tb_usage_record_total_quantity_check");
			given(usageRecordRepository.saveAndFlush(any(UsageRecord.class))).willThrow(violation);

			assertThatThrownBy(() -> create(40)).isSameAs(violation);
		}

		private UsageResult create(int quantity) {
			return usageService.create(SHIP_ID, USER_ID, KEY, new UsageCreateRequest(MEDICATION_ID, quantity));
		}

		private void givenMedication() {
			given(medicationRepository.findById(MEDICATION_ID)).willReturn(Optional.of(medication));
		}

		private void givenLockedLots(StockLot... lots) {
			given(stockLotRepository.findAvailableForUpdate(SHIP_ID, MEDICATION_ID, LotStatus.ACTIVE, TODAY))
					.willReturn(List.of(lots));
		}

		private StockLot lot(Long id, int quantity, String expiryDate, String receivedAt) {
			StockLot lot = new StockLot("L-" + id, quantity, LocalDate.parse(expiryDate), Instant.parse(receivedAt),
					null, ship, medication);
			ReflectionTestUtils.setField(lot, "id", id);
			return lot;
		}

		private UsageRecord existingUsage(int quantity) {
			UsageRecord usageRecord = new UsageRecord(quantity, KEY, NOW, null, ship, medication);
			ReflectionTestUtils.setField(usageRecord, "id", EXISTING_USAGE_ID);
			return usageRecord;
		}

		private DataIntegrityViolationException violation(String constraintName) {
			return new DataIntegrityViolationException(
					"위반", new ConstraintViolationException("위반", null, constraintName));
		}
	}

	@Nested
	@DisplayName("사용 취소")
	class Cancel {

		private static final String REASON = "수량 오기입";

		private User officer;

		@BeforeEach
		void setUpOfficer() {
			officer = officer(USER_ID);
		}

		@Test
		@DisplayName("분배내역대로 원래 로트에 복원하고 기록은 CANCELLED로 남긴다")
		void givenActiveUsage_whenCancel_thenRestoresLotsAndMarksCancelled() {
			StockLot lotA = lot(10L, 100, 90);
			StockLot lotB = lot(11L, 30, 0);
			UsageRecord usage = usage(officer);
			givenUsage(usage, new UsageLotAllocation(30, usage, lotB), new UsageLotAllocation(10, usage, lotA));
			given(userRepository.getReferenceById(USER_ID)).willReturn(officer);

			UsageCancelDto result = cancel();

			assertThat(result.status()).isEqualTo(RecordStatus.CANCELLED);
			assertThat(result.cancelledBy()).isEqualTo("의무사관1");
			assertThat(result.restored()).containsExactly(new AllocationDto(11L, 30), new AllocationDto(10L, 10));
			assertThat(lotB.getRemainingQuantity()).isEqualTo(30);
			assertThat(lotA.getRemainingQuantity()).isEqualTo(100);
			verify(stockLotRepository).findAllByIdForUpdate(any());
		}

		@Test
		@DisplayName("이미 취소된 기록이면 복원하지 않고 처음 취소한 결과를 돌려준다")
		void givenCancelledUsage_whenCancel_thenReturnsExistingWithoutRestore() {
			StockLot lot = lot(10L, 100, 100);
			UsageRecord usage = usage(officer);
			usage.cancel(officer, "먼저 취소", NOW);
			givenUsage(usage, new UsageLotAllocation(40, usage, lot));

			UsageCancelDto result = cancel();

			assertThat(result.status()).isEqualTo(RecordStatus.CANCELLED);
			assertThat(usage.getCancelReason()).isEqualTo("먼저 취소");
			assertThat(lot.getRemainingQuantity()).isEqualTo(100);
			verify(stockLotRepository, never()).findAllByIdForUpdate(any());
		}

		@Test
		@DisplayName("남이 기록한 사용이면 ACCESS_DENIED이고 복원·상태 변경은 없다")
		void givenOthersUsage_whenCancel_thenThrowsAccessDenied() {
			UsageRecord usage = usage(officer(99L));
			given(usageRecordRepository.findByIdForUpdate(EXISTING_USAGE_ID)).willReturn(Optional.of(usage));

			assertThatThrownBy(this::cancel)
					.isInstanceOf(BusinessException.class)
					.extracting("errorCode").isEqualTo(ErrorCode.ACCESS_DENIED);

			assertThat(usage.getStatus()).isEqualTo(RecordStatus.ACTIVE);
			verify(stockLotRepository, never()).findAllByIdForUpdate(any());
		}

		@Test
		@DisplayName("없는 사용기록이면 USAGE_NOT_FOUND")
		void givenMissingUsage_whenCancel_thenThrowsNotFound() {
			given(usageRecordRepository.findByIdForUpdate(EXISTING_USAGE_ID)).willReturn(Optional.empty());

			assertThatThrownBy(this::cancel).isInstanceOf(UsageNotFoundException.class);
		}

		private UsageCancelDto cancel() {
			return usageService.cancel(EXISTING_USAGE_ID, USER_ID, new UsageCancelRequest(REASON));
		}

		private void givenUsage(UsageRecord usage, UsageLotAllocation... allocations) {
			given(usageRecordRepository.findByIdForUpdate(EXISTING_USAGE_ID)).willReturn(Optional.of(usage));
			given(usageLotAllocationRepository.findByUsageRecordIdOrderById(EXISTING_USAGE_ID))
					.willReturn(List.of(allocations));
		}

		private User officer(Long id) {
			User user = new User("officer_" + id, "officer_" + id + "@example.com", "의무사관1", "encoded", Role.MEDICAL_OFFICER, ship);
			ReflectionTestUtils.setField(user, "id", id);
			return user;
		}

		private UsageRecord usage(User recorder) {
			UsageRecord usageRecord = new UsageRecord(40, KEY, NOW, recorder, ship, medication);
			ReflectionTestUtils.setField(usageRecord, "id", EXISTING_USAGE_ID);
			return usageRecord;
		}

		private StockLot lot(Long id, int initialQuantity, int remainingQuantity) {
			StockLot lot = new StockLot("L-" + id, initialQuantity, LocalDate.parse("2027-01-31"),
					Instant.parse("2026-03-01T00:00:00Z"), null, ship, medication);
			ReflectionTestUtils.setField(lot, "id", id);
			lot.subtractQuantity(initialQuantity - remainingQuantity);
			return lot;
		}
	}

	@Nested
	@DisplayName("사용 이력")
	class GetHistory {

		private final UsageHistoryQuery query = new UsageHistoryQuery(null, null, null, null);

		@Test
		@DisplayName("선박이 없으면 SHIP_NOT_FOUND이고 이력을 조회하지 않는다")
		void givenNoShip_whenGetHistory_thenThrowsShipNotFound() {
			given(shipRepository.existsById(SHIP_ID)).willReturn(false);

			assertThatThrownBy(() -> usageService.getHistory(SHIP_ID, query, null, 20))
					.isInstanceOf(ShipNotFoundException.class);
			verifyNoInteractions(usageHistoryQueryMapper);
		}

		@Test
		@DisplayName("조회된 기록이 없으면 분배내역을 조회하지 않고 빈 목록을 돌려준다")
		void givenNoRows_whenGetHistory_thenSkipsAllocationQuery() {
			given(shipRepository.existsById(SHIP_ID)).willReturn(true);
			given(usageHistoryQueryMapper.selectUsages(SHIP_ID, query, null, null, null, 21))
					.willReturn(List.of());

			CursorResponse<UsageHistoryDto> result = usageService.getHistory(SHIP_ID, query, null, 20);

			assertThat(result.content()).isEmpty();
			assertThat(result.hasNext()).isFalse();
			verify(usageHistoryQueryMapper, never()).selectAllocations(any());
		}

		@Test
		@DisplayName("size보다 많이 읽으면 넘친 행을 빼고 분배내역을 조회하며 마지막 행의 커서를 응답한다")
		void givenMoreRowsThanSize_whenGetHistory_thenQueriesAllocationsOfContentOnly() {
			Instant usedAt = Instant.parse("2026-07-21T00:00:00Z");
			UsageCursor after = new UsageCursor(Instant.parse("2026-07-22T00:00:00Z"), 9L);
			given(shipRepository.existsById(SHIP_ID)).willReturn(true);
			given(usageHistoryQueryMapper.selectUsages(SHIP_ID, query, null, null, after, 2))
					.willReturn(List.of(row(8L, usedAt), row(7L, usedAt)));
			given(usageHistoryQueryMapper.selectAllocations(List.of(8L))).willReturn(List.of());

			CursorResponse<UsageHistoryDto> result = usageService.getHistory(SHIP_ID, query, after, 1);

			assertThat(result.content()).extracting(UsageHistoryDto::usageId).containsExactly(8L);
			assertThat(CursorCodec.decode(result.nextCursor(), UsageCursor.class)).isEqualTo(new UsageCursor(usedAt, 8L));
		}

		private UsageHistoryRow row(Long usageId, Instant usedAt) {
			return new UsageHistoryRow(usageId, MEDICATION_ID, "약품", "정", 1, RecordStatus.ACTIVE, usedAt,
					USER_ID, "의무사관", null, null, null);
		}
	}
}
