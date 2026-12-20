import SjTextField from '@common/ui/elements/input/SjTextField';
import SjText from '@common/ui/elements/text/SjText';
import { Box, Grid, IconButton, Paper, Typography } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import SjButton from '@common/ui/elements/button/SjButton';
import { usePersonal } from '@domain/personal/hooks/usePersonal';

interface CertificateFormProps {
  personalHook: ReturnType<typeof usePersonal>;
}

const CertificateForm = ({ personalHook }: CertificateFormProps) => {
  const { certificates, handleCertificateChange, handleRemoveCertificate, handleAddCertificate } = personalHook;

  return (
    <Paper sx={{ p: 3 }}>
      <SjText text="자격증정보" renderType="title" />
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        취득일은 YYYY.MM.DD 형식으로 입력해주세요.
      </Typography>

      {certificates.length === 0 ? (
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
          <Typography variant="body2">등록된 자격증이 없습니다. 아래 버튼으로 자격증을 추가해보세요.</Typography>
        </Box>
      ) : (
        certificates.map((entry, idx) => (
          <Grid container spacing={1.5} key={idx} alignItems="center" sx={{ mb: 1.5 }}>
            <Grid item xs={12} sm={4}>
              <SjTextField
                label="자격증명"
                placeholder="예: 정보처리기사"
                value={entry.certificateName}
                onChange={e => handleCertificateChange(idx, 'certificateName', e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={3.5}>
              <SjTextField
                label="취득기관"
                placeholder="예: 한국산업인력공단"
                value={entry.certificateAcquisitionOrganization}
                onChange={e => handleCertificateChange(idx, 'certificateAcquisitionOrganization', e.target.value)}
              />
            </Grid>
            <Grid item xs={10} sm={3.5}>
              <SjTextField
                label="취득일 (YYYY.MM.DD)"
                placeholder="2023.05.20"
                value={entry.certificateAcquisitionDate}
                onChange={e => handleCertificateChange(idx, 'certificateAcquisitionDate', e.target.value)}
              />
            </Grid>
            <Grid item xs={2} sm={1} display="flex" justifyContent="flex-end">
              <IconButton color="error" aria-label="자격증 삭제" onClick={() => handleRemoveCertificate(idx)}>
                <DeleteIcon />
              </IconButton>
            </Grid>
          </Grid>
        ))
      )}

      <SjButton ButtonType="input" buttonName="자격증추가" onClick={handleAddCertificate} />
    </Paper>
  );
};

export default CertificateForm;
