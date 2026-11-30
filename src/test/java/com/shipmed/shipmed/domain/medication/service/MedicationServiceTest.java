package com.shipmed.shipmed.domain.medication.service;

import com.shipmed.shipmed.domain.medication.dto.MedicationMapperImpl;
import com.shipmed.shipmed.domain.medication.dto.request.MedicationCreateRequest;
import com.shipmed.shipmed.domain.medication.dto.response.MedicationDto;
import com.shipmed.shipmed.domain.medication.entity.Medication;
import com.shipmed.shipmed.domain.medication.repository.MedicationRepository;
import com.shipmed.shipmed.global.request.CursorCodec;
import com.shipmed.shipmed.global.request.IdCursor;
import com.shipmed.shipmed.global.response.CursorResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Limit;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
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
		@DisplayName("요청한 값으로 저장하고 저장된 값을 반환한다")
		void givenValidRequest_whenCreate_thenSavesFieldsAndReturnsDto() {
			given(medicationRepository.save(any(Medication.class))).willReturn(medication(1L));

			MedicationDto result = medicationService.create(new MedicationCreateRequest("약품1", "진통제", "정"));

			ArgumentCaptor<Medication> captor = ArgumentCaptor.forClass(Medication.class);
			verify(medicationRepository).save(captor.capture());
			assertThat(captor.getValue().getName()).isEqualTo("약품1");
			assertThat(captor.getValue().getCategory()).isEqualTo("진통제");
			assertThat(captor.getValue().getUnit()).isEqualTo("정");
			assertThat(result).isEqualTo(new MedicationDto(1L, "약품1", "진통제", "정"));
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
