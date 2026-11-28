package forjun.web.module.blog.infrastructure;

import forjun.web.exception.AppException;
import forjun.web.exception.ErrorCode;
import forjun.web.module.user.application.port.in.UserQuery;
import forjun.web.module.user.application.port.in.dto.GetUserInfoByUserIdQuery;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BlogAuthorLookupAdapterTest {

    @Test
    void mapsUserNotFoundToUnknownAuthor() {
        UserQuery users = mock(UserQuery.class);
        when(users.getUserByUserId(new GetUserInfoByUserIdQuery("unknown")))
                .thenThrow(AppException.of(ErrorCode.USER_NOT_FOUND, "unknown"));

        assertThat(new BlogAuthorLookupAdapter(users).findAuthorId("unknown")).isEmpty();
    }
}
