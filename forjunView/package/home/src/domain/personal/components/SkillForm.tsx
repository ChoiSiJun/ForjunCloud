// 📁 SkillForm.tsx

import SjTextField from '@common/ui/elements/input/SjTextField';
import SjText from '@common/ui/elements/text/SjText';
import SjChipList from '@common/ui/modules/SjChipList';
import SjButton from '@common/ui/elements/button/SjButton';
import { Autocomplete, Paper, Grid, Box, TextField, Typography } from '@mui/material';
import React, { useState, useMemo } from 'react';
import { toast } from 'react-toastify';
import { usePersonal } from '@domain/personal/hooks/usePersonal';

interface SkillFormProps {
  personalHook: ReturnType<typeof usePersonal>;
}

const SkillForm = ({ personalHook }: SkillFormProps) => {
  const { skills, handleAddListItem, handleRemoveListItem } = personalHook;

  const [skillCategory, setSkillCategory] = useState('');
  const [skillName, setSkillName] = useState('');
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);

  // skills를 skillCategory별로 그룹화
  const groupedSkills = useMemo(() => {
    const groups: Record<string, Array<{ skillName: string; originalIndex: number }>> = {};
    skills.forEach((skill, index) => {
      const category = skill.skillCategory || '기타';
      if (!groups[category]) {
        groups[category] = [];
      }
      groups[category].push({ skillName: skill.skillName, originalIndex: index });
    });
    return groups;
  }, [skills]);

  const existingCategories = useMemo(() => Object.keys(groupedSkills), [groupedSkills]);

  const handleAddItem = () => {
    const category = skillCategory.trim();
    const name = skillName.trim();

    if (!category || !name) return;

    const isDuplicate = skills.some(
      s => s.skillCategory.trim().toLowerCase() === category.toLowerCase() && s.skillName.trim().toLowerCase() === name.toLowerCase(),
    );

    if (isDuplicate) {
      const msg = `'${category}' 카테고리에 '${name}' 기술이 이미 등록되어 있습니다.`;
      setDuplicateNotice(msg);
      toast.info(msg);
      return;
    }

    setDuplicateNotice(null);
    handleAddListItem('skills', { skillCategory: category, skillName: name });
    // 추가 후 카테고리는 유지하고 기술명만 초기화하여 연속 입력 지원
    setSkillName('');
  };

  const handleSkillNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddItem();
    }
  };

  const handleSkillNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSkillName(e.target.value);
    if (duplicateNotice) setDuplicateNotice(null);
  };

  return (
    <Paper sx={{ p: 3 }}>
      <SjText renderType="title" text="기술내역" />
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        기술을 추가하면 카테고리가 유지되어 같은 분류의 기술을 연속으로 등록할 수 있습니다.
      </Typography>

      <Grid container spacing={1.5} alignItems="center" sx={{ mb: duplicateNotice ? 1 : 2 }}>
        <Grid item xs={12} sm={4}>
          <Autocomplete
            freeSolo
            options={existingCategories}
            inputValue={skillCategory}
            onInputChange={(_, newInputValue) => {
              setSkillCategory(newInputValue);
              if (duplicateNotice) setDuplicateNotice(null);
            }}
            renderInput={params => (
              <TextField
                {...params}
                id="skill-category-input"
                label="기술 카테고리"
                placeholder="예: 프론트엔드"
                size="small"
                fullWidth
              />
            )}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <SjTextField
            id="skill-name-input"
            label="기술명 (Enter 또는 버튼으로 등록)"
            value={skillName}
            onChange={handleSkillNameChange}
            onKeyDown={handleSkillNameKeyDown}
            placeholder="예: React"
          />
        </Grid>
        <Grid item xs={12} sm={2}>
          <SjButton ButtonType="input" buttonName="추가" onClick={handleAddItem} />
        </Grid>
      </Grid>

      {duplicateNotice && (
        <Typography variant="caption" color="warning.main" sx={{ display: 'block', mb: 2 }}>
          {duplicateNotice}
        </Typography>
      )}

      {Object.keys(groupedSkills).length === 0 ? (
        <Box
          sx={{
            p: 3,
            borderRadius: 2,
            border: '1px dashed',
            borderColor: 'divider',
            textAlign: 'center',
            color: 'text.secondary',
          }}
        >
          <Typography variant="body2">등록된 기술 스택이 없습니다. 카테고리와 기술명을 입력해 추가해보세요.</Typography>
        </Box>
      ) : (
        Object.entries(groupedSkills).map(([category, skillList]) => (
          <Box key={category} sx={{ mb: 3 }}>
            <SjText
              renderType="subtitle"
              text={category}
              sx={{
                mb: 1,
                cursor: 'pointer',
                '&:hover': {
                  color: 'primary.main',
                  textDecoration: 'underline',
                },
              }}
              onClick={() => {
                setSkillCategory(category);
                const skillNameInput = document.getElementById('skill-name-input');
                if (skillNameInput) {
                  skillNameInput.focus();
                }
              }}
            />
            <SjChipList
              dataList={skillList.map(item => item.skillName)}
              onDelete={chipIndex => {
                const { originalIndex } = skillList[chipIndex];
                handleRemoveListItem('skills', originalIndex);
              }}
            />
          </Box>
        ))
      )}
    </Paper>
  );
};

export default SkillForm;
