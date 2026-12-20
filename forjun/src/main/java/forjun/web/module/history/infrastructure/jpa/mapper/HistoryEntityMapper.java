package forjun.web.module.history.infrastructure.jpa.mapper;

import forjun.web.module.history.domain.History;
import forjun.web.module.history.infrastructure.jpa.entity.HistoryEntity;
import forjun.web.module.history.infrastructure.jpa.entity.HistorySkillEntity;
import org.springframework.stereotype.Component;


import java.util.ArrayList;
import java.util.List;

@Component
public class HistoryEntityMapper {

    public HistoryEntity toEntity(History history) {
        if (history == null) return null;

        HistoryEntity entity = HistoryEntity.builder()
                .userId(history.getUserId())
                .category(history.getCategory())
                .project(history.getProject())
                .subject(history.getSubject())
                .description(history.getDescription())
                .historyStartDate(history.getHistoryStartDate())
                .historyEndDate(history.getHistoryEndDate())
                .isPublic(history.getIsPublic())
                .pinned(history.getPinned())
                .build();

        if (history.getHistorySkill() != null) {
            toSkillEntities(history.getHistorySkill())
                    .forEach(entity::addHistorySkill);
        }
        return entity;
    }

    public List<HistorySkillEntity> toSkillEntities(List<String> historySkill) {
        return historySkill.stream()
                .map( skill -> HistorySkillEntity.builder()
                        .skill(skill)
                        .build()
                ).toList();
    }

    public void updateHistoryEntity(History history, HistoryEntity historyEntity) {
        if (historyEntity == null) return;
        List<HistorySkillEntity> historySkillEntities = history.getHistorySkill() == null ? List.of() : toSkillEntities(history.getHistorySkill());
        historyEntity.updateHistory(history.getCategory(),history.getProject(),history.getSubject(),history.getDescription(),history.getHistoryStartDate(),history.getHistoryEndDate(),history.getIsPublic(),history.getPinned(),historySkillEntities);
    }

    public History toDomain(HistoryEntity entity) {
        if (entity == null) return null;

        List<String> skillList = new ArrayList<>();
        if (entity.getHistorySkill() != null) {
            for (HistorySkillEntity skillEntity : entity.getHistorySkill()) {
                skillList.add(skillEntity.getSkill());
            }
        }

        return History.builder()
                .id(entity.getId())
                .userId(entity.getUserId())
                .category(entity.getCategory())
                .project(entity.getProject())
                .subject(entity.getSubject())
                .description(entity.getDescription())
                .historyStartDate(entity.getHistoryStartDate())
                .historyEndDate(entity.getHistoryEndDate())
                .isPublic(entity.getIsPublic() == null ? Boolean.TRUE : entity.getIsPublic())
                .pinned(Boolean.TRUE.equals(entity.getPinned()))
                .historySkill(skillList)
                .build();
    }

    public List<History> toDomains(List<HistoryEntity> entities){
        if (entities == null) return null;
        List<History> list = new ArrayList<>();
        for (HistoryEntity entity : entities) {
            list.add(toDomain(entity));
        }
        return list;
    }
}

