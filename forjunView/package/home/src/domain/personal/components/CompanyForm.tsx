import { useState } from 'react';
import SjTextField from '@common/ui/elements/input/SjTextField';
import SjText from '@common/ui/elements/text/SjText';
import { Box, Checkbox, FormControlLabel, Grid, IconButton, Paper, Typography } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import SjButton from '@common/ui/elements/button/SjButton';
import { usePersonal } from '@domain/personal/hooks/usePersonal';

interface CompanyFormProps {
  personalHook: ReturnType<typeof usePersonal>;
}

const CompanyForm = ({ personalHook }: CompanyFormProps) => {
  const { companies, handleCompanyChange, handleRemoveCompany, handleAddCompany } = personalHook;
  const [currentJobMap, setCurrentJobMap] = useState<Record<number, boolean>>({});

  const isCurrentlyEmployed = (idx: number, startDate: string, endDate: string) => {
    if (idx in currentJobMap) return currentJobMap[idx];
    return Boolean(startDate && !endDate);
  };

  const handleToggleCurrentJob = (idx: number, checked: boolean) => {
    setCurrentJobMap(prev => ({ ...prev, [idx]: checked }));
    if (checked) {
      handleCompanyChange(idx, 'endDate', '');
    }
  };

  const handleAdd = () => {
    setCurrentJobMap(prev => ({ ...prev, [companies.length]: false }));
    handleAddCompany();
  };

  const handleRemove = (idx: number) => {
    setCurrentJobMap(prev => {
      const next: Record<number, boolean> = {};
      companies.forEach((entry, i) => {
        if (i === idx) return;
        const targetIdx = i > idx ? i - 1 : i;
        next[targetIdx] = i in prev ? prev[i] : Boolean(entry.startDate && !entry.endDate);
      });
      return next;
    });
    handleRemoveCompany(idx);
  };

  return (
    <Paper sx={{ p: 3 }}>
      <SjText text="회사정보" renderType="title" />
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        입사일과 퇴사일은 YYYY.MM 형식으로 입력해주세요. 재직 중인 회사는 &quot;재직 중&quot;을 선택할 수 있습니다.
      </Typography>

      {companies.length === 0 ? (
        <Box
          sx={{
            p: 3,
            mb: 2,
            borderRadius: 2,
            border: '1px dashed',
            borderColor: 'divider',
            textAlign: 'center',
            color: 'text.secondary',
          }}
        >
          <Typography variant="body2">등록된 회사 경력이 없습니다. 아래 버튼으로 경력을 추가해보세요.</Typography>
        </Box>
      ) : (
        companies.map((entry, idx) => {
          const isCurrent = isCurrentlyEmployed(idx, entry.startDate, entry.endDate);
          return (
            <Grid container spacing={1.5} key={idx} alignItems="center" sx={{ mb: 1.5 }}>
              <Grid item xs={12} sm={4}>
                <SjTextField
                  label="회사명"
                  placeholder="예: 포준클라우드"
                  value={entry.companyName}
                  onChange={e => handleCompanyChange(idx, 'companyName', e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={2.5}>
                <SjTextField
                  label="입사일 (YYYY.MM)"
                  placeholder="2022.01"
                  value={entry.startDate}
                  onChange={e => handleCompanyChange(idx, 'startDate', e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={2.5}>
                <SjTextField
                  label="퇴사일 (YYYY.MM)"
                  placeholder={isCurrent ? '재직 중' : '2024.06'}
                  value={isCurrent ? '' : entry.endDate}
                  disabled={isCurrent}
                  onChange={e => handleCompanyChange(idx, 'endDate', e.target.value)}
                />
              </Grid>
              <Grid item xs={8} sm={2}>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={isCurrent}
                      onChange={e => handleToggleCurrentJob(idx, e.target.checked)}
                    />
                  }
                  label={<Typography variant="body2">재직 중</Typography>}
                />
              </Grid>
              <Grid item xs={4} sm={1} display="flex" justifyContent="flex-end">
                <IconButton color="error" aria-label="회사 삭제" onClick={() => handleRemove(idx)}>
                  <DeleteIcon />
                </IconButton>
              </Grid>
            </Grid>
          );
        })
      )}

      <SjButton ButtonType="input" buttonName="회사추가" onClick={handleAdd} />
    </Paper>
  );
};

export default CompanyForm;
