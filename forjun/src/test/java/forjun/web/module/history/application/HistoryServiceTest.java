package forjun.web.module.history.application;

import forjun.web.exception.AppException;
import forjun.web.module.history.application.port.in.dto.CreateHistoryCommand;
import forjun.web.module.history.application.port.in.dto.DeleteHistoryCommand;
import forjun.web.module.history.application.port.in.dto.GetHistoryQuery;
import forjun.web.module.history.application.port.in.dto.GetHistorysQuery;
import forjun.web.module.history.application.port.in.dto.GetPublicHistorysQuery;
import forjun.web.module.history.application.port.in.dto.UpdateHistoryCommand;
import forjun.web.module.history.application.port.out.HistoryJpaPort;
import forjun.web.module.history.domain.History;
import forjun.web.module.history.infrastructure.jpa.HistoryJpaAdapter;
import forjun.web.module.history.infrastructure.jpa.entity.HistoryEntity;
import forjun.web.module.history.infrastructure.jpa.mapper.HistoryEntityMapper;
import forjun.web.module.history.infrastructure.jpa.repository.HistoryRepository;
import forjun.web.module.user.application.port.in.UserQuery;
import forjun.web.module.user.domain.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

class HistoryServiceTest {
    private final HistoryJpaPort port = mock(HistoryJpaPort.class);
    private final UserQuery userQuery = mock(UserQuery.class);
    private final HistoryService service = new HistoryService(port, userQuery);

    @Test
    void ownerCanUpdateHistory() {
        givenOwner("owner");

        service.updateHistory(command());

        verify(port).updateHistory(argThat(history ->
                history.getId().equals(10)
                        && history.getUserId().equals("owner")
                        && history.getProject().equals("updated project")));
    }

    @Test
    void anotherUserCannotUpdateHistory() {
        givenOwner("another-user");

        AppException exception = assertThrows(AppException.class,
                () -> service.updateHistory(command()));

        assertThat(exception.getErrorCode()).isEqualTo("HISTORY_NOT_ACCESS");
        assertThat(exception.getHttpStatus()).isEqualTo(HttpStatus.FORBIDDEN);
        verify(port, never()).updateHistory(any());
    }

    @Test
    void missingHistoryReturnsNotFound() {
        when(port.getHistory(10)).thenReturn(Optional.empty());

        AppException exception = assertThrows(AppException.class,
                () -> service.updateHistory(command()));

        assertThat(exception.getErrorCode()).isEqualTo("HISTORY_NOT_FOUND");
        assertThat(exception.getHttpStatus()).isEqualTo(HttpStatus.NOT_FOUND);
        verify(port, never()).updateHistory(any());
    }

    @Test
    void missingOwnerCannotUpdateHistory() {
        givenOwner(null);

        AppException exception = assertThrows(AppException.class,
                () -> service.updateHistory(command()));

        assertThat(exception.getHttpStatus()).isEqualTo(HttpStatus.FORBIDDEN);
        verify(port, never()).updateHistory(any());
    }

    private void givenOwner(String userId) {
        HistoryEntity entity = HistoryEntity.builder().id(10).userId(userId).build();
        History history = new HistoryEntityMapper().toDomain(entity);
        when(port.getHistory(10)).thenReturn(Optional.of(history));
    }

    @Test
    void ownerCanReadHistory() {
        givenOwner("owner");

        History history = service.getHistory(new GetHistoryQuery("owner", 10));

        assertThat(history.getId()).isEqualTo(10);
        assertThat(history.getUserId()).isEqualTo("owner");
    }

    @Test
    void anotherUserCannotReadHistory() {
        givenOwner("another-user");

        assertFailure(HttpStatus.FORBIDDEN, "HISTORY_NOT_ACCESS",
                () -> service.getHistory(new GetHistoryQuery("owner", 10)));
    }

    @Test
    void missingHistoryCannotBeRead() {
        when(port.getHistory(10)).thenReturn(Optional.empty());

        assertFailure(HttpStatus.NOT_FOUND, "HISTORY_NOT_FOUND",
                () -> service.getHistory(new GetHistoryQuery("owner", 10)));
    }

    @Test
    void historyWithoutOwnerCannotBeRead() {
        givenOwner(null);

        assertFailure(HttpStatus.FORBIDDEN, "HISTORY_NOT_ACCESS",
                () -> service.getHistory(new GetHistoryQuery("owner", 10)));
    }

    @Test
    void ownerCanDeleteHistory() {
        givenOwner("owner");

        service.deleteHistory(new DeleteHistoryCommand("owner", 10));

        verify(port).deleteHistory(10);
    }

    @Test
    void anotherUserCannotDeleteHistory() {
        givenOwner("another-user");

        assertFailure(HttpStatus.FORBIDDEN, "HISTORY_NOT_ACCESS",
                () -> service.deleteHistory(new DeleteHistoryCommand("owner", 10)));
        verify(port, never()).deleteHistory(anyInt());
    }

    @Test
    void missingHistoryCannotBeDeleted() {
        when(port.getHistory(10)).thenReturn(Optional.empty());

        assertFailure(HttpStatus.NOT_FOUND, "HISTORY_NOT_FOUND",
                () -> service.deleteHistory(new DeleteHistoryCommand("owner", 10)));
        verify(port, never()).deleteHistory(anyInt());
    }

    @Test
    void historyWithoutOwnerCannotBeDeleted() {
        givenOwner(null);

        assertFailure(HttpStatus.FORBIDDEN, "HISTORY_NOT_ACCESS",
                () -> service.deleteHistory(new DeleteHistoryCommand("owner", 10)));
        verify(port, never()).deleteHistory(anyInt());
    }

    private void assertFailure(HttpStatus status, String code, Runnable action) {
        AppException exception = assertThrows(AppException.class, action::run);
        assertThat(exception.getHttpStatus()).isEqualTo(status);
        assertThat(exception.getErrorCode()).isEqualTo(code);
    }

    @Test
    void createHistoryAppliesDefaultsAndAllowsNullEndDate() {
        CreateHistoryCommand createCommand = new CreateHistoryCommand(
                "owner", "SI", "ongoing project", "subject", "description", List.of("Java"),
                LocalDate.of(2026, 1, 1), null, null, null
        );

        service.createHistory(createCommand);

        verify(port).saveHistory(argThat(history ->
                history.getHistoryEndDate() == null
                        && Boolean.TRUE.equals(history.getIsPublic())
                        && Boolean.FALSE.equals(history.getPinned())));
    }

    @Test
    void createAndUpdateHistoryRejectStartDateAfterEndDate() {
        CreateHistoryCommand invalidCreate = new CreateHistoryCommand(
                "owner", "SI", "bad dates", "subject", "description", List.of("Java"),
                LocalDate.of(2026, 3, 1), LocalDate.of(2026, 2, 1), true, false
        );
        assertFailure(HttpStatus.BAD_REQUEST, "HISTORY_INVALID_DATE_RANGE",
                () -> service.createHistory(invalidCreate));
        verify(port, never()).saveHistory(any());

        givenOwner("owner");
        UpdateHistoryCommand invalidUpdate = new UpdateHistoryCommand(
                "owner", 10, "SI", "bad dates", "subject", "description", List.of("Java"),
                LocalDate.of(2026, 3, 1), LocalDate.of(2026, 2, 1), false, true
        );
        assertFailure(HttpStatus.BAD_REQUEST, "HISTORY_INVALID_DATE_RANGE",
                () -> service.updateHistory(invalidUpdate));
        verify(port, never()).updateHistory(any());
    }

    @Test
    void updateHistoryPersistsVisibilityAndPinnedFlags() {
        givenOwner("owner");
        UpdateHistoryCommand updateCmd = new UpdateHistoryCommand(
                "owner", 10, "SI", "pinned private", "subject", "description", List.of("Java"),
                LocalDate.of(2026, 1, 1), null, false, true
        );

        service.updateHistory(updateCmd);

        verify(port).updateHistory(argThat(history ->
                Boolean.FALSE.equals(history.getIsPublic())
                        && Boolean.TRUE.equals(history.getPinned())
                        && history.getHistoryEndDate() == null));
    }

    @Test
    void getHistorysWithAllOrBlankSortsPinnedFirstThenStartDateDesc() {
        History olderPinned = History.builder().id(1).project("older-pinned")
                .historyStartDate(LocalDate.of(2024, 1, 1)).isPublic(false).pinned(true).build();
        History newestUnpinned = History.builder().id(2).project("newest-unpinned")
                .historyStartDate(LocalDate.of(2026, 5, 1)).isPublic(true).pinned(false).build();
        History newerPinned = History.builder().id(3).project("newer-pinned")
                .historyStartDate(LocalDate.of(2025, 6, 1)).isPublic(true).pinned(true).build();

        when(port.getHistorys("ALL", "owner")).thenReturn(List.of(newestUnpinned, olderPinned, newerPinned));

        List<History> fromAll = service.getHistorys(new GetHistorysQuery("all", "owner"));
        assertThat(fromAll).extracting(History::getId).containsExactly(3, 1, 2);

        List<History> fromBlank = service.getHistorys(new GetHistorysQuery("  ", "owner"));
        assertThat(fromBlank).extracting(History::getId).containsExactly(3, 1, 2);
    }

    @Test
    void getPublicHistorysFiltersPrivateAndSortsPinnedFirst() {
        when(userQuery.getUserByUserId(any())).thenReturn(User.builder().historyPrivate("PUBLIC").build());

        History privatePinned = History.builder().id(1).project("private-pinned")
                .historyStartDate(LocalDate.of(2026, 6, 1)).isPublic(false).pinned(true).build();
        History publicUnpinned = History.builder().id(2).project("public-unpinned")
                .historyStartDate(LocalDate.of(2026, 5, 1)).isPublic(true).pinned(false).build();
        History legacyNullPublicPinned = History.builder().id(3).project("legacy-pinned")
                .historyStartDate(LocalDate.of(2024, 1, 1)).isPublic(null).pinned(true).build();

        when(port.getHistorys("ALL", "owner")).thenReturn(List.of(privatePinned, publicUnpinned, legacyNullPublicPinned));

        List<History> result = service.getPublicHistorys(new GetPublicHistorysQuery("ALL", "owner"));

        assertThat(result).extracting(History::getId).containsExactly(3, 2);
    }

    @Test
    void jpaAdapterQueriesAllUserHistoriesWhenCategoryIsAllOrBlank() {
        HistoryRepository repository = mock(HistoryRepository.class);
        HistoryEntityMapper mapper = new HistoryEntityMapper();
        HistoryJpaAdapter adapter = new HistoryJpaAdapter(mapper, repository);

        when(repository.findByUserIdOrderByHistoryStartDateDesc("owner")).thenReturn(List.of());
        when(repository.findByCategoryAndUserIdOrderByHistoryStartDateDesc("SI", "owner")).thenReturn(List.of());

        adapter.getHistorys("ALL", "owner");
        adapter.getHistorys(" ", "owner");
        adapter.getHistorys("SI", "owner");

        verify(repository, times(2)).findByUserIdOrderByHistoryStartDateDesc("owner");
        verify(repository, times(1)).findByCategoryAndUserIdOrderByHistoryStartDateDesc("SI", "owner");
    }

    @Test
    void entityMapperMapsAndNormalizesVisibilityAndPinned() {
        HistoryEntityMapper mapper = new HistoryEntityMapper();
        HistoryEntity legacyEntity = HistoryEntity.builder()
                .id(1).userId("owner").category("SI").project("legacy")
                .historyStartDate(LocalDate.of(2025, 1, 1))
                .isPublic(null).pinned(null)
                .build();

        History domain = mapper.toDomain(legacyEntity);
        assertThat(domain.getIsPublic()).isTrue();
        assertThat(domain.getPinned()).isFalse();

        mapper.updateHistoryEntity(History.builder()
                .id(1).userId("owner").category("SM").project("updated")
                .historyStartDate(LocalDate.of(2025, 2, 1)).historyEndDate(null)
                .isPublic(false).pinned(true).historySkill(List.of("Java"))
                .build(), legacyEntity);

        assertThat(legacyEntity.getIsPublic()).isFalse();
        assertThat(legacyEntity.getPinned()).isTrue();
        assertThat(legacyEntity.getHistoryEndDate()).isNull();
    }

    private UpdateHistoryCommand command() {
        return new UpdateHistoryCommand("owner", 10, "project", "updated project",
                "subject", "description", List.of("Java"),
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 2, 1), true, false);
    }
}
