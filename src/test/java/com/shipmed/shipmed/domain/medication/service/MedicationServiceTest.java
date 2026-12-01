package com.shipmed.shipmed.domain.medication.service;

import com.shipmed.shipmed.domain.medication.dto.MedicationMapperImpl;
import com.shipmed.shipmed.domain.medication.dto.request.MedicationCreateRequest;
import com.shipmed.shipmed.domain.medication.dto.response.MedicationDto;
import com.shipmed.shipmed.domain.medication.entity.Medication;
import com.shipmed.shipmed.domain.medication.exception.MedicationDuplicateException;
import com.shipmed.shipmed.domain.medication.repository.MedicationRepository;
import com.shipmed.shipmed.global.request.CursorCodec;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Limit;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class MedicationServiceTest {

	@Mock
	private MedicationRepository medicationRepository;

	private MedicationService medicationService;

	@BeforeEach
	void setUp() {
		medicationService = new MedicationServiceImpl(medicationRepository, new MedicationMapperImpl());
	}

	@Nested
	@DisplayName("약품 등록")
	class Create {
		@Test
		@DisplayName("이름과 단위의 앞뒤 공백을 지워 중복을 확인하고 저장한다")
		void givenNameAndUnitWithSpaces_whenCreate_thenChecksAndSavesStrippedValues() {
			MedicationDto result = medicationService.create(new MedicationCreateRequest(" 약품1 ", "진통제", " 정 "));

			ArgumentCaptor<Medication> captor = ArgumentCaptor.forClass(Medication.class);
			verify(medicationRepository).existsByNameIgnoreCaseAndUnitIgnoreCase("약품1", "정");
			verify(medicationRepository).saveAndFlush(captor.capture());
			assertThat(captor.getValue().getName()).isEqualTo("약품1");
			assertThat(captor.getValue().getCategory()).isEqualTo("진통제");
			assertThat(captor.getValue().getUnit()).isEqualTo("정");
			assertThat(result).isEqualTo(new MedicationDto(null, "약품1", "진통제", "정"));
		}

		@Test
		@DisplayName("같은 이름과 단위가 있으면 저장하지 않고 MedicationDuplicateException")
		void givenExistingNameAndUnit_whenCreate_thenThrowsDuplicate() {
			given(medicationRepository.existsByNameIgnoreCaseAndUnitIgnoreCase("약품1", "정")).willReturn(true);

			assertThatThrownBy(() -> medicationService.create(new MedicationCreateRequest("약품1", null, "정")))
					.isInstanceOf(MedicationDuplicateException.class);
			verify(medicationRepository, never()).saveAndFlush(any(Medication.class));
		}

		@Test
		@DisplayName("겹친 요청이 uq_medication_name_unit을 위반하면 MedicationDuplicateException으로 바꾼다")
		void givenNameUnitIndexViolation_whenCreate_thenThrowsDuplicate() {
			given(medicationRepository.saveAndFlush(any(Medication.class))).willThrow(new DataIntegrityViolationException(
					"위반", new ConstraintViolationException("위반", null, "uq_medication_name_unit")));

			assertThatThrownBy(() -> medicationService.create(new MedicationCreateRequest("약품1", null, "정")))
					.isInstanceOf(MedicationDuplicateException.class);
		}
	}

	@Nested
	@DisplayName("약품 목록")
	class GetAllMedications {
		@Test
		@DisplayName("커서 다음부터 조회하고, 넘치지 않으면 nextCursor는 null")
		void givenCursorAndRemainingRows_whenGetAllMedications_thenReturnsRowsAndNoNext() {
			given(medicationRepository.findByIdGreaterThanOrderByIdAsc(2L, Limit.of(3)))
					.willReturn(List.of(medication(3L)));

			CursorResponse<MedicationDto> result = medicationService.getAllMedications(new IdCursor(2L), 2);

			assertThat(result.content()).containsExactly(new MedicationDto(3L, "약품3", "진통제", "정"));
			assertThat(result.hasNext()).isFalse();
			assertThat(result.nextCursor()).isNull();
		}
	}

	private Medication medication(Long id) {
		Medication medication = new Medication("약품" + id, "진통제", "정");
		ReflectionTestUtils.setField(medication, "id", id);
		return medication;
	}
}
