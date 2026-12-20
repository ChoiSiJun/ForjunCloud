import SjSelectBox from '@common/ui/elements/input/SjSelectBox';
import SjTextField from '@common/ui/elements/input/SjTextField';
import SjDatePicker from '@common/ui/modules/SjDatePicker';
import SjInputList from '@common/ui/modules/SjInputList';
import { Box, Button, Checkbox, FormControlLabel, Grid, Paper, Stack, Switch, Typography } from '@mui/material';
import dayjs, { Dayjs } from 'dayjs';
import { useFormik } from 'formik';
import { useCallback, useEffect, useState } from 'react';
import * as Yup from 'yup';
import { HistorySaveRequest, HistoryUpdateRequest } from '@domain/history/api/HistoryApi';
import { HistoryCategory, HistoryCategoryFilter } from '@domain/history/History';
import BoardEditor from '@common/ui/template/BoardEditor';
import useFileUploadMutation from '@domain/upload/api/useFileUploadMutation';
import useHistoryQuery from '@domain/history/api/useHistoryQuery';

interface RegisterProps<T> {
  onClick: (params: T) => void | Promise<void>;
  catagory: HistoryCategoryFilter;
  id?: number; // 수정 모드일 때 history id
}

const resolveInitialCategory = (catagory: HistoryCategoryFilter): HistoryCategory => {
  if (catagory === 'ALL') return 'SI';
  return catagory;
};

const Register = <T extends HistorySaveRequest | HistoryUpdateRequest>({ onClick, catagory, id }: RegisterProps<T>) => {
  /** 상태 */
  const isEditMode = !!id && id > 0;
  const { data } = useHistoryQuery({ id: isEditMode ? id : 0 });
  const [description, setDescription] = useState<string>('');
  const [startDate, setStartDate] = useState<Dayjs | null>(null);
  const [endDate, setEndDate] = useState<Dayjs | null>(null);
  const [isOngoing, setIsOngoing] = useState<boolean>(false);
  const [skillList, setSkillList] = useState<string[]>([]);

  const { mutateAsync: uploadFile } = useFileUploadMutation();
  const uploadHistoryImage = async (file: File) => {
    const { url } = await uploadFile({ uploadFile: file, directory: 'history' });
    return url;
  };

  /** Hook */
  const registerForm = useFormik<HistorySaveRequest | HistoryUpdateRequest>({
    initialValues: {
      ...(isEditMode && id ? { id } : {}),
      category: resolveInitialCategory(catagory),
      project: '',
      subject: '',
      description: '',
      historyStartDate: '',
      historyEndDate: null,
      historySkill: [],
      isPublic: true,
      pinned: false,
    },

    validationSchema: Yup.object({
      category: Yup.string().required('유형선택은 필수입니다.'),
      project: Yup.string().trim().required('프로젝트명은 필수입니다.'),
      historyStartDate: Yup.string().required('시작날짜를 선택해주세요.'),
      historyEndDate: Yup.string()
        .nullable()
        .test('date-order', '종료날짜는 시작날짜보다 빠를 수 없습니다.', (value, ctx) => {
          const { historyStartDate } = ctx.parent as { historyStartDate?: string };
          if (!historyStartDate || !value) return true;
          return !dayjs(value).isBefore(dayjs(historyStartDate), 'day');
        }),
    }),

    onSubmit: async values => {
      const submitValues = {
        ...values,
        description,
        historyEndDate: isOngoing ? null : values.historyEndDate || null,
        isPublic: values.isPublic ?? true,
        pinned: values.pinned ?? false,
      };
      await onClick(submitValues as T);
    },
  });

  const { setFieldValue } = registerForm;

  // 수정 모드일 때 데이터가 로드되면 폼 값 업데이트
  useEffect(() => {
    if (isEditMode && data) {
      const parsedStart = data.historyStartDate ? dayjs(data.historyStartDate) : null;
      const parsedEnd = data.historyEndDate ? dayjs(data.historyEndDate) : null;
      const ongoing = !data.historyEndDate;

      setFieldValue('id', data.id);
      setFieldValue('category', data.category);
      setFieldValue('project', data.project || '');
      setFieldValue('subject', data.subject || '');
      setFieldValue('description', data.description || '');
      setFieldValue('historyStartDate', data.historyStartDate || '');
      setFieldValue('historyEndDate', data.historyEndDate || null);
      setFieldValue('historySkill', data.historySkill || []);
      setFieldValue('isPublic', data.isPublic ?? true);
      setFieldValue('pinned', data.pinned ?? false);

      setDescription(data.description || '');
      setStartDate(parsedStart && parsedStart.isValid() ? parsedStart : null);
      setEndDate(parsedEnd && parsedEnd.isValid() ? parsedEnd : null);
      setIsOngoing(ongoing);
      setSkillList(data.historySkill || []);
    }
  }, [isEditMode, data, setFieldValue]);

  const onChangeStartDate = (value: Dayjs | null) => {
    setStartDate(value);
    const historyStartDate = value && value.isValid() ? value.format('YYYY-MM-DD') : '';
    setFieldValue('historyStartDate', historyStartDate);
  };

  const onChangeEndDate = (value: Dayjs | null) => {
    setEndDate(value);
    const historyEndDate = value && value.isValid() ? value.format('YYYY-MM-DD') : null;
    setFieldValue('historyEndDate', historyEndDate);
  };

  const handleToggleOngoing = (checked: boolean) => {
    setIsOngoing(checked);
    if (checked) {
      setEndDate(null);
      setFieldValue('historyEndDate', null);
    }
  };

  const onChangeSkillList = useCallback(
    (valueList: string[]) => {
      setSkillList(valueList);
      setFieldValue('historySkill', valueList);
    },
    [setFieldValue],
  );

  const dateRangeInvalid =
    !isOngoing &&
    Boolean(registerForm.values.historyStartDate && registerForm.values.historyEndDate) &&
    dayjs(registerForm.values.historyEndDate).isBefore(dayjs(registerForm.values.historyStartDate), 'day');

  let endDateHelperText: string | undefined;
  if (dateRangeInvalid) {
    endDateHelperText = '종료날짜는 시작날짜보다 빠를 수 없습니다.';
  } else if (registerForm.touched.historyEndDate) {
    endDateHelperText = registerForm.errors.historyEndDate as string | undefined;
  }

  return (
    <Box
      component="form"
      noValidate
      onSubmit={registerForm.handleSubmit}
      sx={{
        maxHeight: '80vh',
        overflowY: 'auto',
        px: 1,
        py: 0.5,
      }}
    >
      <Grid container spacing={2} component="main">
        <Grid item xs={12} sm={6}>
          <SjSelectBox
            menuItem={[
              { name: 'SI', value: 'SI' },
              { name: 'SM', value: 'SM' },
              { name: 'R&D', value: 'RND' },
              { name: 'Toy', value: 'TOY' },
            ]}
            defaultValue={registerForm.values.category}
            label="유형"
            name="category"
            onChange={registerForm.handleChange}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Paper variant="outlined" sx={{ px: 2, py: 0.75, height: '100%', display: 'flex', alignItems: 'center' }}>
            <Stack direction="row" spacing={2} flexWrap="wrap" alignItems="center">
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={registerForm.values.isPublic ?? true}
                    onChange={e => setFieldValue('isPublic', e.target.checked)}
                  />
                }
                label={<Typography variant="body2">공개</Typography>}
              />
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    color="warning"
                    checked={registerForm.values.pinned ?? false}
                    onChange={e => setFieldValue('pinned', e.target.checked)}
                  />
                }
                label={<Typography variant="body2">대표 프로젝트 고정</Typography>}
              />
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12}>
          <SjTextField
            label="프로젝트"
            name="project"
            value={registerForm.values.project}
            onChange={registerForm.handleChange}
            onBlur={registerForm.handleBlur}
            error={Boolean(registerForm.touched.project && registerForm.errors.project)}
            helperText={registerForm.touched.project ? (registerForm.errors.project as string | undefined) : undefined}
          />
        </Grid>

        <Grid item xs={12}>
          <SjTextField
            label="주제"
            name="subject"
            value={registerForm.values.subject}
            onChange={registerForm.handleChange}
            onBlur={registerForm.handleBlur}
            error={Boolean(registerForm.touched.subject && registerForm.errors.subject)}
            helperText={registerForm.touched.subject ? (registerForm.errors.subject as string | undefined) : undefined}
          />
        </Grid>

        <Grid item xs={12} sm={5}>
          <SjDatePicker
            label="시작날짜"
            onDateChange={onChangeStartDate}
            initialDate={startDate}
            error={Boolean(registerForm.touched.historyStartDate && registerForm.errors.historyStartDate)}
            helperText={registerForm.touched.historyStartDate ? (registerForm.errors.historyStartDate as string | undefined) : undefined}
          />
        </Grid>

        <Grid item xs={12} sm={5}>
          <SjDatePicker
            label="종료날짜"
            onDateChange={onChangeEndDate}
            initialDate={endDate}
            disabled={isOngoing}
            error={dateRangeInvalid || Boolean(registerForm.touched.historyEndDate && registerForm.errors.historyEndDate)}
            helperText={endDateHelperText}
          />
        </Grid>

        <Grid item xs={12} sm={2} display="flex" alignItems="center">
          <FormControlLabel
            control={<Checkbox checked={isOngoing} onChange={e => handleToggleOngoing(e.target.checked)} />}
            label={<Typography variant="body2">진행 중</Typography>}
          />
        </Grid>

        <Grid item xs={12}>
          <SjInputList label="기술 스택 (Skill)" name="skill" listHeight={90} onChangeList={onChangeSkillList} initialList={skillList} />
        </Grid>

        <Grid item xs={12}>
          <BoardEditor value={description} setValue={setDescription} uploadImage={uploadHistoryImage} />
        </Grid>

        <Grid item xs={12}>
          <Button type="submit" fullWidth variant="contained" disabled={registerForm.isSubmitting} sx={{ mt: 1, mb: 1 }}>
            {isEditMode ? '수정' : '등록'}
          </Button>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Register;
