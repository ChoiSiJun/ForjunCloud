package forjun.web.module.blog.infrastructure;

import forjun.web.exception.AppException;
import forjun.web.exception.ErrorCode;
import forjun.web.module.blog.application.port.out.BlogAuthorLookup;
import forjun.web.module.user.application.port.in.UserQuery;
import forjun.web.module.user.application.port.in.dto.GetUserInfoByUserIdQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.OptionalLong;

@Component
@RequiredArgsConstructor
public class BlogAuthorLookupAdapter implements BlogAuthorLookup {

    private final UserQuery users;

    @Override
    public OptionalLong findAuthorId(String userId) {
        try {
            return OptionalLong.of(users.getUserByUserId(new GetUserInfoByUserIdQuery(userId)).getId());
        } catch (AppException ex) {
            if (ErrorCode.USER_NOT_FOUND.getCode().equals(ex.getErrorCode())) {
                return OptionalLong.empty();
            }
            throw ex;
        }
    }
}
