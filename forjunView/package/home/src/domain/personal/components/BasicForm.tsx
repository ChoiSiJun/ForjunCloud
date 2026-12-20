import { Avatar, Button, Grid, Paper, TextField, Typography, Dialog, DialogContent, IconButton, Box, Divider, Stack } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useState } from 'react';
import { usePersonal } from '@domain/personal/hooks/usePersonal';

interface BasicFormProps {
  personalHook: ReturnType<typeof usePersonal>;
}

const BasicForm = ({ personalHook }: BasicFormProps) => {
  const { formik, previewImage, handleFileChange, handleRemoveProfileImage, hasPendingFile } = personalHook;
  const [imageDialogOpen, setImageDialogOpen] = useState(false);

  const handleImageClick = () => {
    if (previewImage) {
      setImageDialogOpen(true);
    }
  };

  const handleCloseDialog = () => {
    setImageDialogOpen(false);
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" sx={{ mb: 2 }}>
        기본 정보
      </Typography>
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={12} display="flex" flexDirection="column" alignItems="center">
          <Avatar
            src={previewImage || undefined}
            sx={{
              width: 120,
              height: 120,
              mb: 1.5,
              cursor: previewImage ? 'pointer' : 'default',
              '&:hover': previewImage ? { opacity: 0.8 } : {},
            }}
            onClick={handleImageClick}
          />
          <Stack direction="row" spacing={1}>
            <Button variant="contained" component="label" size="small" disabled={personalHook.isSaving}>
              이미지 선택
              <input type="file" disabled={personalHook.isSaving} hidden accept="image/*" onChange={handleFileChange} />
            </Button>
            {previewImage && (
              <Button
                variant="outlined"
                color="error"
                size="small"
                startIcon={<DeleteOutlineIcon />}
                disabled={personalHook.isSaving}
                onClick={handleRemoveProfileImage}
              >
                {hasPendingFile ? '선택 취소' : '이미지 제거'}
              </Button>
            )}
          </Stack>
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="이름"
            name="name"
            value={formik.values.name}
            onChange={formik.handleChange}
            error={!!(formik.touched.name && formik.errors.name)}
            helperText={formik.touched.name && formik.errors.name}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="직무"
            name="job"
            value={formik.values.job}
            onChange={formik.handleChange}
            error={!!(formik.touched.job && formik.errors.job)}
            helperText={formik.touched.job && formik.errors.job}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="학력"
            name="education"
            value={formik.values.education || ''}
            onChange={formik.handleChange}
            error={!!(formik.touched.education && formik.errors.education)}
            helperText={formik.touched.education && formik.errors.education}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="학점"
            name="gradePointAverage"
            value={formik.values.gradePointAverage || ''}
            onChange={formik.handleChange}
            error={!!(formik.touched.gradePointAverage && formik.errors.gradePointAverage)}
            helperText={formik.touched.gradePointAverage && formik.errors.gradePointAverage}
          />
        </Grid>
        <Grid item xs={12}>
          <TextField
            fullWidth
            label="자기소개"
            name="introduction"
            value={formik.values.introduction || ''}
            onChange={formik.handleChange}
            error={!!(formik.touched.introduction && formik.errors.introduction)}
            helperText={formik.touched.introduction && formik.errors.introduction}
            multiline
            rows={4}
          />
        </Grid>

        <Grid item xs={12}>
          <Divider sx={{ my: 1 }} />
          <Typography variant="subtitle1" fontWeight={600} sx={{ mt: 1 }}>
            외부 링크 및 연락처
          </Typography>
          <Typography variant="caption" color="text.secondary">
            입력한 항목만 공개 프로필 헤더에 버튼으로 표시됩니다. URL은 https:// 형식으로 입력해주세요.
          </Typography>
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="이메일"
            name="email"
            type="email"
            placeholder="user@example.com"
            value={formik.values.email || ''}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={!!(formik.touched.email && formik.errors.email)}
            helperText={formik.touched.email && formik.errors.email}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="GitHub URL"
            name="githubUrl"
            placeholder="https://github.com/username"
            value={formik.values.githubUrl || ''}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={!!(formik.touched.githubUrl && formik.errors.githubUrl)}
            helperText={formik.touched.githubUrl && formik.errors.githubUrl}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="LinkedIn URL"
            name="linkedinUrl"
            placeholder="https://linkedin.com/in/username"
            value={formik.values.linkedinUrl || ''}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={!!(formik.touched.linkedinUrl && formik.errors.linkedinUrl)}
            helperText={formik.touched.linkedinUrl && formik.errors.linkedinUrl}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="웹사이트 URL"
            name="websiteUrl"
            placeholder="https://example.com"
            value={formik.values.websiteUrl || ''}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={!!(formik.touched.websiteUrl && formik.errors.websiteUrl)}
            helperText={formik.touched.websiteUrl && formik.errors.websiteUrl}
          />
        </Grid>
      </Grid>

      {/* 이미지 확대 Dialog */}
      <Dialog
        open={imageDialogOpen}
        onClose={handleCloseDialog}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            backgroundColor: 'transparent',
            boxShadow: 'none',
          },
        }}
      >
        <IconButton
          aria-label="close"
          onClick={handleCloseDialog}
          sx={{
            position: 'absolute',
            right: 8,
            top: 8,
            zIndex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            color: 'white',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.7)',
            },
          }}
        >
          <CloseIcon />
        </IconButton>
        <DialogContent sx={{ p: 0, display: 'flex', justifyContent: 'center' }}>
          <Box
            component="img"
            src={previewImage || ''}
            alt="프로필 이미지"
            sx={{
              maxWidth: '100%',
              maxHeight: '90vh',
              objectFit: 'contain',
            }}
          />
        </DialogContent>
      </Dialog>
    </Paper>
  );
};

export default BasicForm;
