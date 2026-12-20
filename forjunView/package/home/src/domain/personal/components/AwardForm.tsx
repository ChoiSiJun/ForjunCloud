// 📁 AwardForm.tsx

import SjTextField from '@common/ui/elements/input/SjTextField';
import SjText from '@common/ui/elements/text/SjText';
import SjChipList from '@common/ui/modules/SjChipList';
import SjButton from '@common/ui/elements/button/SjButton';
import { Box, Paper, Grid, Typography } from '@mui/material';
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { usePersonal } from '@domain/personal/hooks/usePersonal';

interface AwardFormProps {
  personalHook: ReturnType<typeof usePersonal>;
}

const AwardForm = ({ personalHook }: AwardFormProps) => {
  const { awards, handleAddListItem, handleRemoveListItem } = personalHook;

  const [inputValue, setInputValue] = useState('');
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);

  const dataList = awards.map(item => item.awardName);

  const handleAddItem = () => {
    const value = inputValue.trim();

    if (!value) return;

    const isDuplicate = awards.some(item => item.awardName.trim().toLowerCase() === value.toLowerCase());
    if (isDuplicate) {
      const msg = `'${value}' 수상 내역이 이미 등록되어 있습니다.`;
      setDuplicateNotice(msg);
      toast.info(msg);
      return;
    }

    setDuplicateNotice(null);
    handleAddListItem('awards', value);
    setInputValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddItem();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    if (duplicateNotice) setDuplicateNotice(null);
  };

  return (
    <Paper sx={{ p: 3 }}>
      <SjText renderType="title" text="수상내역" />

      <Grid container spacing={1.5} alignItems="center" sx={{ mb: duplicateNotice ? 1 : 2, mt: 0.5 }}>
        <Grid item xs={12} sm={10}>
          <SjTextField
            label="수상 내역 추가 (Enter 또는 버튼으로 등록)"
            value={inputValue}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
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

      {dataList.length === 0 ? (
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
          <Typography variant="body2">등록된 수상 내역이 없습니다.</Typography>
        </Box>
      ) : (
        <SjChipList dataList={dataList} onDelete={idx => handleRemoveListItem('awards', idx)} />
      )}
    </Paper>
  );
};

export default AwardForm;
