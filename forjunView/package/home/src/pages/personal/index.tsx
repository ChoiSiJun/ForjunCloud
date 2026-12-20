import { Box, Button, Chip, Divider, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import SaveIcon from '@mui/icons-material/Save';
import PushPinIcon from '@mui/icons-material/PushPin';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';

import SjButton from '@common/ui/elements/button/SjButton';
import ProfileSummarySection from '@pages/profile-summary';
import { useSilentHistoryListQuery } from '@domain/history/api/useHistoyListQuery';
import { CATEGORY_SHORT_LABELS, formatProjectDuration, toHistoryCategorySlug } from '@domain/history/utils/careerMetrics';
import { useAppSelector } from '@store/ReduxHooks';
import CompanyForm from '../../domain/personal/components/CompanyForm';
import AwardForm from '../../domain/personal/components/AwardForm';
import SkillForm from '../../domain/personal/components/SkillForm';
import CertificateForm from '../../domain/personal/components/CertificateForm';
import { usePersonal } from '../../domain/personal/hooks/usePersonal';
import BasicForm from '../../domain/personal/components/BasicForm';

const Personal = () => {
  const personalHook = usePersonal();
  const { data: allHistories } = useSilentHistoryListQuery({ category: 'ALL' });
  const pinnedProjects = useMemo(
    () => (allHistories || []).filter(item => item.pinned === true),
    [allHistories],
  );
  const { hash } = useLocation();
  const userId = useAppSelector(state => state.Auth.userId);
  const [activeTab, setActiveTab] = useState<'edit' | 'summary'>(hash === '#profile-summary' ? 'summary' : 'edit');

  useEffect(() => {
    if (hash === '#profile-summary') {
      setActiveTab('summary');
    }
  }, [hash]);

  const hasValidUserId = Boolean(userId && userId !== 'GUEST');
  const publicProfilePath = hasValidUserId ? `/web/${encodeURIComponent(userId)}/profile` : '';

  const handleOpenPublicProfile = () => {
    if (!publicProfilePath) return;
    window.open(publicProfilePath, '_blank', 'noopener,noreferrer');
  };

  const handleCopyPublicLink = async () => {
    if (!publicProfilePath) return;
    const fullUrl = `${window.location.origin}${publicProfilePath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success('공개 프로필 링크가 복사되었습니다.');
    } catch {
      toast.error('링크 복사에 실패했습니다.');
    }
  };

  const hasUnsavedChanges = personalHook.formik.dirty || personalHook.hasImageChanges;

  return (
    <Box
      sx={{
        p: { xs: 2, sm: 3 },
        maxWidth: 960,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        pb: hasUnsavedChanges && activeTab === 'edit' ? 12 : 4,
      }}
    >
      {/* 상단 헤더 및 공개 프로필 진입점 */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
      >
        <Box>
          <Typography variant="h5" fontWeight={700}>
            자기소개서 / 프로필
          </Typography>
          <Typography variant="body2" color="text.secondary">
            프로필 정보와 경력을 관리하고 공개 페이지로 공유할 수 있습니다.
          </Typography>
        </Box>
        {hasValidUserId && (
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Button
              variant="outlined"
              size="small"
              startIcon={<OpenInNewIcon />}
              onClick={handleOpenPublicProfile}
            >
              공개 프로필 보기
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<ContentCopyIcon />}
              onClick={handleCopyPublicLink}
            >
              링크 복사
            </Button>
          </Stack>
        )}
      </Stack>

      {/* 상단 탭 */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs
          value={activeTab}
          onChange={(_, value: 'edit' | 'summary') => setActiveTab(value)}
          aria-label="프로필 관리 탭"
        >
          <Tab label="프로필 편집" value="edit" />
          <Tab label="핵심 경력 요약" value="summary" />
        </Tabs>
      </Box>

      {activeTab === 'edit' ? (
        <Box component="form" onSubmit={personalHook.formik.handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* 기본 정보 */}
          <BasicForm personalHook={personalHook} />

          {/* 대표 프로젝트 바로가기 */}
          <Paper sx={{ p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <PushPinIcon color="warning" fontSize="small" />
                <Typography variant="h6">대표 프로젝트 바로가기</Typography>
              </Stack>
              <Button component={Link} to="/forjun/history/all" size="small" endIcon={<ArrowForwardIcon />}>
                전체 경력 관리
              </Button>
            </Stack>
            <Divider sx={{ mb: 2 }} />
            {pinnedProjects.length === 0 ? (
              <Box
                sx={{
                  p: 2.5,
                  borderRadius: 2,
                  border: '1px dashed',
                  borderColor: 'divider',
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  alignItems: { xs: 'flex-start', sm: 'center' },
                  justifyContent: 'space-between',
                  gap: 1.5,
                }}
              >
                <Typography variant="body2" color="text.secondary">
                  지정된 대표 프로젝트가 없습니다. 전체 경력 화면에서 대표 프로젝트를 고정하면 공개 프로필 상단에 노출됩니다.
                </Typography>
                <Button component={Link} to="/forjun/history/all" variant="outlined" size="small" sx={{ flexShrink: 0 }}>
                  전체 경력에서 지정하기
                </Button>
              </Box>
            ) : (
              <Stack spacing={1.25}>
                {pinnedProjects.map(project => {
                  const categorySlug = toHistoryCategorySlug(project.category);
                  const detailPath = `/forjun/history/${categorySlug}?historyId=${project.id}`;
                  const durationText = formatProjectDuration(project.historyStartDate, project.historyEndDate);

                  return (
                    <Paper
                      key={project.id}
                      variant="outlined"
                      sx={{
                        px: 2,
                        py: 1.5,
                        borderRadius: 2,
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        alignItems: { xs: 'flex-start', sm: 'center' },
                        justifyContent: 'space-between',
                        gap: 1.5,
                      }}
                    >
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
                          {project.category && (
                            <Chip
                              label={CATEGORY_SHORT_LABELS[project.category] || project.category}
                              size="small"
                              color="primary"
                              variant="outlined"
                            />
                          )}
                          <Typography variant="subtitle1" fontWeight={600} noWrap>
                            {project.project}
                          </Typography>
                          {durationText && (
                            <Chip label={durationText} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                          )}
                        </Stack>
                        {project.subject && (
                          <Typography variant="body2" color="text.secondary" noWrap>
                            {project.subject}
                          </Typography>
                        )}
                      </Box>
                      <Button
                        component={Link}
                        to={detailPath}
                        size="small"
                        variant="outlined"
                        endIcon={<ArrowForwardIcon />}
                        sx={{ flexShrink: 0 }}
                      >
                        바로가기
                      </Button>
                    </Paper>
                  );
                })}
              </Stack>
            )}
          </Paper>

          {/* 회사 정보 */}
          <CompanyForm personalHook={personalHook} />

          {/* 기술 */}
          <SkillForm personalHook={personalHook} />

          {/* 자격증 정보 */}
          <CertificateForm personalHook={personalHook} />

          {/* 수상 내역 */}
          <AwardForm personalHook={personalHook} />

          {/* 기본 제출 버튼 */}
          <SjButton ButtonType="submit" buttonName="저장" disabled={personalHook.isSaving || personalHook.formik.isSubmitting} />

          {/* 미저장 변경사항 하단 고정(Sticky) 저장 바 */}
          {hasUnsavedChanges && (
            <Paper
              elevation={6}
              sx={{
                position: 'sticky',
                bottom: 16,
                zIndex: 100,
                px: 3,
                py: 1.75,
                borderRadius: 2.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 2,
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'warning.main',
              }}
            >
              <Typography variant="body2" fontWeight={600} color="warning.dark">
                저장되지 않은 변경사항이 있습니다.
              </Typography>
              <Button
                type="submit"
                variant="contained"
                startIcon={<SaveIcon />}
                disabled={personalHook.isSaving || personalHook.formik.isSubmitting}
              >
                {personalHook.isSaving ? '저장 중...' : '변경사항 저장'}
              </Button>
            </Paper>
          )}
        </Box>
      ) : (
        <Box id="profile-summary">
          <ProfileSummarySection />
        </Box>
      )}
    </Box>
  );
};

export default Personal;
