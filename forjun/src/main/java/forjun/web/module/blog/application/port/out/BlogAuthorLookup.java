package forjun.web.module.blog.application.port.out;

import java.util.OptionalLong;

public interface BlogAuthorLookup {

    OptionalLong findAuthorId(String userId);
}
