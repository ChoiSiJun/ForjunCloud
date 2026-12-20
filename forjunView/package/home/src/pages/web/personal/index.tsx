import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Divider, Grid, Paper, Stack, Typography, alpha, useTheme } from '@mui/material';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Work as WorkIcon,
  School as SchoolIcon,
  EmojiEvents as AwardIcon,
  Verified as CertificateIcon,
  Code as CodeIcon,
  Person as PersonIcon,
  Email as EmailIcon,
  GitHub as GitHubIcon,
  LinkedIn as LinkedInIcon,
  Language as LanguageIcon,
  Print as PrintIcon,
  Description as DescriptionIcon,
  PushPin as PushPinIcon,
  ArrowForward as ArrowForwardIcon,
} from '@mui/icons-material';
import { Viewer } from '@toast-ui/react-editor';
import '@toast-ui/editor/dist/toastui-editor-viewer.css';
import usePublicPersonal from '@domain/personal/hooks/usePublicPersonal';
import { usePublicHistorySummary } from '@domain/history/hooks/usePublicHistory';
import {
  CATEGORY_SHORT_LABELS,
  calculateTotalCareerDuration,
  formatProjectDuration,
  getTopSkillsFromHistories,
  toHistoryCategorySlug,
  toSafeExternalUrl,
  toSafeMailtoUrl,
} from '@domain/history/utils/careerMetrics';
import useRecordPublicPageView from '@domain/pageview/hooks/useRecordPublicPageView';
import { usePublicProfileSummary } from '@domain/profile-summary/hooks/useProfileSummary';
import WepContentBox from '@pages/web/components/WebContentBox';
import PublicProfileSummary from '@pages/web/profile-summary';

const OpenPersonal = () => {
  const { userId } = useParams();
  const { hash, pathname } = useLocation();
  const basePath = pathname.startsWith('/forjun/web') ? '/forjun/web' : '/web';
  const personal = usePublicPersonal(userId || '');
  const summary = usePublicProfileSummary(userId || '');
  const { data: publicHistories } = usePublicHistorySummary(userId);
  const summaryRef = useRef<HTMLDivElement>(null);
  const originalTitleRef = useRef<string | null>(null);
  const [printMode, setPrintMode] = useState<'resume' | 'projects' | null>(null);
  const isLoading = personal.isLoading || (!personal.isFetchedAfterMount && personal.isFetching);
  const isError = personal.isFetchedAfterMount && personal.isError;
  const personalData = personal.isFetchedAfterMount && personal.isSuccess ? personal.data : undefined;
  const summaryLoading = summary.isLoading || (!summary.isFetchedAfterMount && summary.isFetching);
  const summaryError = summary.isFetchedAfterMount && summary.isError;
  const publishedSummary = summary.isFetchedAfterMount && summary.isSuccess && summary.data?.published ? summary.data : undefined;
  const requestedSummary = hash === '#profile-summary';
  useRecordPublicPageView(userId, 'PERSONAL', Boolean(personalData));
  const theme = useTheme();

  useEffect(() => {
    if (requestedSummary) summaryRef.current?.scrollIntoView({ block: 'start' });
  }, [requestedSummary, isLoading, isError, summaryLoading, summaryError, publishedSummary]);

  // 인쇄 종료 시 원래 document.title 및 printMode 복원 + 렌더 완료 후 인쇄 실행
  useEffect(() => {
    if (!printMode) return undefined;

    const restoreAfterPrint = () => {
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
      setPrintMode(null);
    };

    window.addEventListener('afterprint', restoreAfterPrint);

    let raf2 = 0;
    let timer = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        timer = window.setTimeout(() => {
          window.print();
        }, 80);
      });
    });

    return () => {
      window.removeEventListener('afterprint', restoreAfterPrint);
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [printMode]);

  // 언마운트 시 document.title 원복 보장
  useEffect(() => {
    return () => {
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
    };
  }, []);

  const totalCareerDuration = useMemo(
    () => calculateTotalCareerDuration(personalData?.companies),
    [personalData?.companies],
  );

  const topSkills = useMemo(() => {
    if (publicHistories && publicHistories.length > 0) {
      const fromHistories = getTopSkillsFromHistories(publicHistories, 5).map(s => s.skill);
      if (fromHistories.length > 0) return fromHistories;
    }
    return (personalData?.skills || []).map(s => s.skillName).filter(Boolean).slice(0, 5);
  }, [publicHistories, personalData?.skills]);

  const pinnedProjects = useMemo(
    () => (publicHistories || []).filter(item => item.pinned === true),
    [publicHistories],
  );

  const handlePrint = (mode: 'resume' | 'projects') => {
    if (mode === 'projects' && pinnedProjects.length === 0) return;
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title;
    }
    const baseName = (personalData?.name || 'profile').trim() || 'profile';
    document.title = mode === 'projects' ? `${baseName}_대표프로젝트` : `${baseName}_이력서`;
    setPrintMode(mode);
  };

  const formatShortDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString();
  };

  const summarySection = (publishedSummary || summaryLoading || summaryError || requestedSummary) && (
    <Box id="profile-summary" ref={summaryRef} sx={{ gridColumn: '1 / -1' }}>
      {publishedSummary && <PublicProfileSummary data={publishedSummary} />}
      {summaryLoading && <CircularProgress size={24} aria-label="핵심 경력 요약 불러오는 중" />}
      {summaryError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" disabled={summary.isFetching} onClick={() => summary.refetch()}>
              다시 시도
            </Button>
          }
        >
          핵심 경력 요약을 불러오지 못했습니다.
        </Alert>
      )}
      {requestedSummary && summary.isFetchedAfterMount && summary.isSuccess && !publishedSummary && (
        <Typography color="text.secondary">공개된 핵심 경력 요약이 없습니다.</Typography>
      )}
    </Box>
  );

  if (isLoading || isError || !personalData) {
    return (
      <WepContentBox color="#000" bgColor="#f5f7fa">
        <Stack spacing={2} sx={{ width: '90%', maxWidth: 1200, py: { xs: 3, md: 5 } }}>
          {summarySection}
          {isLoading && (
            <Typography role="status" color="text.secondary">
              프로필 정보를 불러오는 중...
            </Typography>
          )}
          {!isLoading && isError && <Alert severity="error">프로필 정보를 불러올 수 없습니다.</Alert>}
          {!isLoading && !isError && !publishedSummary && !summaryLoading && (
            <Typography color="text.secondary">공개된 자기소개서가 없습니다.</Typography>
          )}
        </Stack>
      </WepContentBox>
    );
  }

  const safeMailto = toSafeMailtoUrl(personalData.email);
  const safeGithub = toSafeExternalUrl(personalData.githubUrl);
  const safeLinkedin = toSafeExternalUrl(personalData.linkedinUrl);
  const safeWebsite = toSafeExternalUrl(personalData.websiteUrl);
  const hasContactLinks = Boolean(safeMailto || safeGithub || safeLinkedin || safeWebsite);

  // 기술을 카테고리별로 그룹화
  const groupedSkills = personalData.skills?.reduce(
    (acc, skill) => {
      const category = skill.skillCategory || '기타';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(skill.skillName);
      return acc;
    },
    {} as Record<string, string[]>,
  );

  const isProjectsPrint = printMode === 'projects';

  return (
    <WepContentBox color="#000" bgColor="#f5f7fa">
      <Box
        sx={{
          width: { xs: '95%', sm: '90%', md: '85%', lg: '1200px' },
          maxWidth: 1200,
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '320px minmax(0, 1fr)' },
          alignItems: 'start',
          gap: 4,
          py: { xs: 3, md: 5 },
          '@media print': isProjectsPrint
            ? { display: 'none' }
            : {
                width: '100%',
                maxWidth: '100%',
                gridTemplateColumns: '1fr',
                gap: 2,
                py: 0,
              },
        }}
      >
        {/* 프로필 카드 */}
        <Paper
          elevation={0}
          sx={{
            p: { xs: 3, sm: 4 },
            gridColumn: '1 / -1',
            background: `linear-gradient(135deg, ${theme.palette?.primary?.main || '#21438f'} 0%, ${theme.palette?.primary?.dark || '#152548'} 100%)`,
            borderRadius: 3,
            color: 'white',
            position: 'relative',
            overflow: 'hidden',
            '&::before': {
              content: '""',
              position: 'absolute',
              top: 0,
              right: 0,
              width: '200px',
              height: '200px',
              background: `radial-gradient(circle, ${alpha('#fff', 0.1)} 0%, transparent 70%)`,
              borderRadius: '50%',
              transform: 'translate(30%, -30%)',
            },
            '@media print': {
              background: 'none',
              color: '#111827',
              border: '1px solid #d1d5db',
              p: 2.5,
            },
          }}
        >
          {/* 우상단 PDF 내보내기 버튼 (이력서 / 대표 프로젝트 분리 출력) */}
          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            justifyContent="flex-end"
            useFlexGap
            sx={{
              position: { xs: 'static', sm: 'absolute' },
              top: 16,
              right: 16,
              zIndex: 2,
              mb: { xs: 1.5, sm: 0 },
              '@media print': {
                display: 'none',
              },
            }}
          >
            <Button
              variant="outlined"
              size="small"
              startIcon={<PrintIcon />}
              disabled={printMode !== null}
              onClick={() => handlePrint('resume')}
              sx={{
                color: 'white',
                borderColor: 'rgba(255,255,255,0.45)',
                textTransform: 'none',
                '&:hover': {
                  borderColor: 'white',
                  bgcolor: 'rgba(255,255,255,0.12)',
                },
              }}
            >
              이력서 PDF
            </Button>
            {pinnedProjects.length > 0 && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<DescriptionIcon />}
                disabled={printMode !== null}
                onClick={() => handlePrint('projects')}
                sx={{
                  color: 'white',
                  borderColor: 'rgba(255,255,255,0.45)',
                  textTransform: 'none',
                  '&:hover': {
                    borderColor: 'white',
                    bgcolor: 'rgba(255,255,255,0.12)',
                  },
                }}
              >
                대표 프로젝트 PDF
              </Button>
            )}
          </Stack>

          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              position: 'relative',
              zIndex: 1,
            }}
          >
            <Avatar
              src={personalData.profileImageUrl || undefined}
              sx={{
                width: 120,
                height: 120,
                mb: 2,
                border: '4px solid white',
                boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
              }}
            />
            <Typography
              component="h1"
              variant="h4"
              sx={{
                fontWeight: 700,
                mb: 0.5,
                textAlign: 'center',
              }}
            >
              {personalData.name || '-'}
            </Typography>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 400,
                opacity: 0.9,
                textAlign: 'center',
                mb: hasContactLinks ? 2.5 : 1,
              }}
            >
              {personalData.job || '-'}
            </Typography>

            {/* 외부 링크 / 연락처 버튼 */}
            {hasContactLinks && (
              <Stack
                direction="row"
                spacing={1}
                flexWrap="wrap"
                justifyContent="center"
                useFlexGap
              >
                {safeMailto && (
                  <Button
                    component="a"
                    href={safeMailto}
                    size="small"
                    variant="contained"
                    startIcon={<EmailIcon />}
                    sx={{
                      bgcolor: 'rgba(255,255,255,0.16)',
                      color: 'white',
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' },
                      '@media print': { color: '#111827', bgcolor: 'transparent', border: '1px solid #d1d5db' },
                    }}
                  >
                    {personalData.email}
                  </Button>
                )}
                {safeGithub && (
                  <Button
                    component="a"
                    href={safeGithub}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="small"
                    variant="contained"
                    startIcon={<GitHubIcon />}
                    sx={{
                      bgcolor: 'rgba(255,255,255,0.16)',
                      color: 'white',
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' },
                      '@media print': { color: '#111827', bgcolor: 'transparent', border: '1px solid #d1d5db' },
                    }}
                  >
                    GitHub
                  </Button>
                )}
                {safeLinkedin && (
                  <Button
                    component="a"
                    href={safeLinkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="small"
                    variant="contained"
                    startIcon={<LinkedInIcon />}
                    sx={{
                      bgcolor: 'rgba(255,255,255,0.16)',
                      color: 'white',
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' },
                      '@media print': { color: '#111827', bgcolor: 'transparent', border: '1px solid #d1d5db' },
                    }}
                  >
                    LinkedIn
                  </Button>
                )}
                {safeWebsite && (
                  <Button
                    component="a"
                    href={safeWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="small"
                    variant="contained"
                    startIcon={<LanguageIcon />}
                    sx={{
                      bgcolor: 'rgba(255,255,255,0.16)',
                      color: 'white',
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' },
                      '@media print': { color: '#111827', bgcolor: 'transparent', border: '1px solid #d1d5db' },
                    }}
                  >
                    Website
                  </Button>
                )}
              </Stack>
            )}
          </Box>
        </Paper>

        {/* 경력 요약 지표 카드 */}
        <Grid container spacing={2} sx={{ gridColumn: '1 / -1' }}>
          <Grid item xs={6} md={3}>
            <Paper
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'white',
                height: '100%',
              }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                총 경력 기간
              </Typography>
              <Typography variant="h5" fontWeight={700} color="primary" sx={{ mt: 0.5 }}>
                {totalCareerDuration}
              </Typography>
            </Paper>
          </Grid>
          <Grid item xs={6} md={3}>
            <Paper
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'white',
                height: '100%',
              }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                공개 프로젝트
              </Typography>
              <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                {Array.isArray(publicHistories) ? `${publicHistories.length}건` : '-'}
              </Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'white',
                height: '100%',
              }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 1 }}>
                주력 기술 Top 5
              </Typography>
              {topSkills.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  등록된 기술이 없습니다.
                </Typography>
              ) : (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {topSkills.map(skill => (
                    <Chip
                      key={skill}
                      label={skill}
                      size="small"
                      sx={{
                        bgcolor: alpha(theme.palette.primary.main, 0.1),
                        color: theme.palette.primary.main,
                        fontWeight: 600,
                      }}
                    />
                  ))}
                </Stack>
              )}
            </Paper>
          </Grid>
        </Grid>

        {/* 대표 프로젝트 섹션 (이력서 인쇄 시 분리하여 숨김) */}
        {pinnedProjects.length > 0 && (
          <Paper
            elevation={0}
            sx={{
              gridColumn: '1 / -1',
              p: { xs: 2.5, sm: 4 },
              borderRadius: 3,
              border: `1px solid ${theme.palette.divider}`,
              bgcolor: 'white',
              '@media print': { display: 'none' },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2.5 }}>
              <PushPinIcon sx={{ mr: 1.25, color: theme.palette.warning.main, fontSize: 26 }} />
              <Typography component="h2" variant="h5" fontWeight={700}>
                대표 프로젝트
              </Typography>
            </Box>
            <Divider sx={{ mb: 3 }} />
            <Grid container spacing={2.5}>
              {pinnedProjects.map(project => {
                const categorySlug = toHistoryCategorySlug(project.category);
                const detailPath = `${basePath}/${encodeURIComponent(userId || '')}/profile/history/${categorySlug}?historyId=${project.id}`;
                const skills = project.historySkill || [];
                const previewSkills = skills.slice(0, 4);
                const extraSkillCount = Math.max(0, skills.length - previewSkills.length);
                const durationText = formatProjectDuration(project.historyStartDate, project.historyEndDate);

                return (
                  <Grid item xs={12} md={6} key={project.id}>
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 2.5,
                        height: '100%',
                        borderRadius: 2.5,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 1.5,
                        borderColor: alpha(theme.palette.warning.main, 0.45),
                        bgcolor: alpha(theme.palette.warning.light, 0.05),
                        transition: 'box-shadow 0.2s ease, transform 0.2s ease',
                        '&:hover': {
                          boxShadow: `0 6px 20px ${alpha(theme.palette.primary.main, 0.12)}`,
                          transform: 'translateY(-2px)',
                        },
                        '@media print': {
                          boxShadow: 'none',
                          transform: 'none',
                          bgcolor: '#ffffff',
                          borderColor: '#d1d5db',
                          breakInside: 'avoid',
                        },
                      }}
                    >
                      <Box>
                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                          {project.category && (
                            <Chip
                              label={CATEGORY_SHORT_LABELS[project.category] || project.category}
                              size="small"
                              color="primary"
                              variant="outlined"
                            />
                          )}
                          <Chip
                            icon={<PushPinIcon sx={{ fontSize: 14 }} />}
                            label="대표"
                            size="small"
                            color="warning"
                          />
                        </Stack>

                        <Typography variant="h6" fontWeight={700} sx={{ mb: 0.5, wordBreak: 'break-word' }}>
                          {project.project}
                        </Typography>
                        {project.subject && (
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 1, wordBreak: 'break-word' }}>
                            {project.subject}
                          </Typography>
                        )}

                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                          <Typography variant="caption" color="text.secondary">
                            {formatShortDate(project.historyStartDate)} ~ {project.historyEndDate ? formatShortDate(project.historyEndDate) : '진행 중'}
                          </Typography>
                          {durationText && (
                            <Chip label={durationText} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                          )}
                        </Stack>

                        {previewSkills.length > 0 && (
                          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                            {previewSkills.map((skill, idx) => (
                              <Chip
                                key={`${skill}-${idx}`}
                                label={skill}
                                size="small"
                                sx={{
                                  bgcolor: alpha(theme.palette.primary.main, 0.08),
                                  color: theme.palette.primary.main,
                                  fontWeight: 600,
                                  fontSize: '0.75rem',
                                }}
                              />
                            ))}
                            {extraSkillCount > 0 && (
                              <Chip label={`+${extraSkillCount}`} size="small" variant="outlined" sx={{ fontSize: '0.75rem' }} />
                            )}
                          </Stack>
                        )}
                      </Box>

                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', '@media print': { display: 'none' } }}>
                        <Button
                          component={Link}
                          to={detailPath}
                          size="small"
                          endIcon={<ArrowForwardIcon />}
                          sx={{ textTransform: 'none', fontWeight: 600 }}
                        >
                          상세 보기
                        </Button>
                      </Box>
                    </Paper>
                  </Grid>
                );
              })}
            </Grid>
          </Paper>
        )}

        {summarySection}

        {/* 기본 정보 카드 */}
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: 3,
            border: `1px solid ${theme.palette.divider}`,
            bgcolor: 'white',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <PersonIcon sx={{ mr: 1, color: theme.palette?.primary?.main || '#21438f' }} />
            <Typography variant="h6" fontWeight={600}>
              기본 정보
            </Typography>
          </Box>
          <Divider sx={{ mb: 2 }} />
          <Stack spacing={2}>
            {personalData.education && (
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                  <SchoolIcon sx={{ fontSize: 18, mr: 1, color: theme.palette?.text?.secondary || '#5A6A85' }} />
                  <Typography variant="caption" color="text.secondary" fontWeight={500}>
                    학력
                  </Typography>
                </Box>
                <Typography variant="body1" sx={{ ml: 4 }}>
                  {personalData.education}
                </Typography>
              </Box>
            )}
            {personalData.gradePointAverage && (
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={500} sx={{ ml: 4 }}>
                  학점
                </Typography>
                <Typography variant="body1" sx={{ ml: 4 }}>
                  {personalData.gradePointAverage}
                </Typography>
              </Box>
            )}
          </Stack>
        </Paper>

        {/* 메인 컨텐츠 영역 */}
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          {/* 자기소개 */}
          {personalData.introduction && (
            <Paper
              elevation={0}
              sx={{
                p: 4,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'white',
                background: `linear-gradient(135deg, ${alpha(theme.palette.primary.light, 0.3)} 0%, transparent 100%)`,
                '@media print': { background: 'none', p: 2.5 },
              }}
            >
              <Typography
                variant="h5"
                fontWeight={700}
                sx={{
                  mb: 3,
                  background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                  backgroundClip: 'text',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  '@media print': {
                    background: 'none',
                    WebkitTextFillColor: '#111827',
                    mb: 1.5,
                  },
                }}
              >
                자기소개
              </Typography>
              <Typography
                variant="body1"
                sx={{
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.8,
                  color: theme.palette.text.primary,
                  fontSize: '1.05rem',
                }}
              >
                {personalData.introduction}
              </Typography>
            </Paper>
          )}

          {/* 회사 정보 */}
          {personalData.companies && personalData.companies.length > 0 && (
            <Paper
              elevation={0}
              sx={{
                p: 4,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'white',
                '@media print': { p: 2.5 },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <WorkIcon sx={{ mr: 1.5, color: theme.palette.primary.main, fontSize: 28 }} />
                <Typography variant="h5" fontWeight={700}>
                  경력 사항
                </Typography>
              </Box>
              <Divider sx={{ mb: 3 }} />
              <Stack spacing={3}>
                {personalData.companies.map((company, idx) => (
                  <Box
                    key={idx}
                    sx={{
                      p: 3,
                      borderRadius: 2,
                      bgcolor: alpha(theme.palette.primary.light, 0.1),
                      border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
                      transition: 'all 0.3s ease',
                      '&:hover': {
                        transform: 'translateY(-2px)',
                        boxShadow: `0 8px 24px ${alpha(theme.palette.primary.main, 0.15)}`,
                        borderColor: alpha(theme.palette.primary.main, 0.3),
                      },
                    }}
                  >
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={4}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mb: 0.5 }}>
                          회사명
                        </Typography>
                        <Typography variant="h6" fontWeight={600} color="primary">
                          {company.companyName || '-'}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mb: 0.5 }}>
                          입사일
                        </Typography>
                        <Typography variant="body1">{company.startDate || '-'}</Typography>
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mb: 0.5 }}>
                          퇴사일
                        </Typography>
                        <Typography variant="body1">{company.endDate || '재직 중'}</Typography>
                      </Grid>
                    </Grid>
                  </Box>
                ))}
              </Stack>
            </Paper>
          )}

          {/* 기술 내역 */}
          {groupedSkills && Object.keys(groupedSkills).length > 0 && (
            <Paper
              elevation={0}
              sx={{
                p: 4,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'white',
                '@media print': { p: 2.5 },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <CodeIcon sx={{ mr: 1.5, color: theme.palette.primary.main, fontSize: 28 }} />
                <Typography variant="h5" fontWeight={700}>
                  기술 스택
                </Typography>
              </Box>
              <Divider sx={{ mb: 3 }} />
              <Stack spacing={3}>
                {Object.entries(groupedSkills).map(([category, skills]) => (
                  <Box key={category}>
                    <Typography
                      variant="h6"
                      fontWeight={600}
                      sx={{
                        mb: 2,
                        color: theme.palette.text.primary,
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <Box
                        sx={{
                          width: 4,
                          height: 20,
                          bgcolor: theme.palette.primary.main,
                          borderRadius: 1,
                          mr: 1.5,
                        }}
                      />
                      {category}
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                      {skills.map((skill, idx) => (
                        <Chip
                          key={idx}
                          label={skill}
                          sx={{
                            bgcolor: alpha(theme.palette.primary.main, 0.1),
                            color: theme.palette.primary.main,
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            height: 36,
                            '&:hover': {
                              bgcolor: alpha(theme.palette.primary.main, 0.2),
                            },
                          }}
                        />
                      ))}
                    </Box>
                  </Box>
                ))}
              </Stack>
            </Paper>
          )}

          {/* 자격증 정보 */}
          {personalData.certificates && personalData.certificates.length > 0 && (
            <Paper
              elevation={0}
              sx={{
                p: 4,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'white',
                '@media print': { p: 2.5 },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <CertificateIcon sx={{ mr: 1.5, color: theme.palette.primary.main, fontSize: 28 }} />
                <Typography variant="h5" fontWeight={700}>
                  자격증
                </Typography>
              </Box>
              <Divider sx={{ mb: 3 }} />
              <Stack spacing={2}>
                {personalData.certificates.map((certificate, idx) => (
                  <Box
                    key={idx}
                    sx={{
                      p: 3,
                      borderRadius: 2,
                      bgcolor: alpha(theme.palette.success.light, 0.1),
                      border: `1px solid ${alpha(theme.palette.success.main, 0.2)}`,
                      transition: 'all 0.3s ease',
                      '&:hover': {
                        transform: 'translateX(4px)',
                        borderColor: alpha(theme.palette.success.main, 0.4),
                      },
                    }}
                  >
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={4}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mb: 0.5 }}>
                          자격증명
                        </Typography>
                        <Typography variant="body1" fontWeight={600} color="success.dark">
                          {certificate.certificateName || '-'}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mb: 0.5 }}>
                          취득기관
                        </Typography>
                        <Typography variant="body1">{certificate.certificateAcquisitionOrganization || '-'}</Typography>
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mb: 0.5 }}>
                          취득일
                        </Typography>
                        <Typography variant="body1">{certificate.certificateAcquisitionDate || '-'}</Typography>
                      </Grid>
                    </Grid>
                  </Box>
                ))}
              </Stack>
            </Paper>
          )}

          {/* 수상 내역 */}
          {personalData.awards && personalData.awards.length > 0 && (
            <Paper
              elevation={0}
              sx={{
                p: 4,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                bgcolor: 'white',
                '@media print': { p: 2.5 },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <AwardIcon sx={{ mr: 1.5, color: theme.palette.warning.main, fontSize: 28 }} />
                <Typography variant="h5" fontWeight={700}>
                  수상 내역
                </Typography>
              </Box>
              <Divider sx={{ mb: 3 }} />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                {personalData.awards.map((award, idx) => (
                  <Chip
                    key={idx}
                    label={award.awardName}
                    icon={<AwardIcon />}
                    sx={{
                      bgcolor: alpha(theme.palette.warning.main, 0.1),
                      color: theme.palette.warning.dark,
                      fontWeight: 600,
                      fontSize: '0.95rem',
                      height: 40,
                      '&:hover': {
                        bgcolor: alpha(theme.palette.warning.main, 0.2),
                      },
                    }}
                  />
                ))}
              </Box>
            </Paper>
          )}
        </Box>
      </Box>

      {/* 대표 프로젝트 전용 인쇄 뷰 (화면에서는 숨김, 대표 프로젝트 PDF 출력 시에만 표시) */}
      {isProjectsPrint && pinnedProjects.length > 0 && (
        <Box
          sx={{
            display: 'none',
            '@media print': {
              display: 'block',
              width: '100%',
              bgcolor: '#ffffff',
              color: '#111827',
              px: 1,
              py: 0,
            },
          }}
        >
          {/* 상단 포트폴리오 헤더 */}
          <Box sx={{ pb: 2, mb: 3, borderBottom: '2px solid #111827' }}>
            <Typography variant="h4" fontWeight={800} sx={{ mb: 0.75 }}>
              대표 프로젝트 포트폴리오
            </Typography>
            <Stack direction="row" spacing={2} flexWrap="wrap" alignItems="center" useFlexGap>
              <Typography variant="subtitle1" fontWeight={600}>
                {personalData.name || '-'} · {personalData.job || '-'}
              </Typography>
              {personalData.email && (
                <Typography variant="body2" color="text.secondary">
                  {personalData.email}
                </Typography>
              )}
              {safeGithub && (
                <Typography variant="body2" color="text.secondary">
                  {safeGithub}
                </Typography>
              )}
              <Typography variant="body2" fontWeight={600} color="primary" sx={{ ml: 'auto' }}>
                총 {pinnedProjects.length}개 프로젝트
              </Typography>
            </Stack>
          </Box>

          {/* 대표 프로젝트별 상세 페이지 */}
          {pinnedProjects.map((project, idx) => {
            const projectNum = String(idx + 1).padStart(2, '0');
            const durationText = formatProjectDuration(project.historyStartDate, project.historyEndDate);
            const skills = project.historySkill || [];

            return (
              <Box
                key={project.id}
                sx={{
                  breakBefore: idx > 0 ? 'page' : 'auto',
                  pageBreakBefore: idx > 0 ? 'always' : 'auto',
                  pb: 3,
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="subtitle2" fontWeight={800} color="primary">
                    PROJECT {projectNum}
                  </Typography>
                  {project.category && (
                    <Chip
                      label={CATEGORY_SHORT_LABELS[project.category] || project.category}
                      size="small"
                      variant="outlined"
                    />
                  )}
                </Stack>

                <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5, wordBreak: 'break-word' }}>
                  {project.project}
                </Typography>

                {project.subject && (
                  <Typography variant="subtitle1" color="text.secondary" sx={{ mb: 1, wordBreak: 'break-word' }}>
                    {project.subject}
                  </Typography>
                )}

                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    {formatShortDate(project.historyStartDate)} ~ {project.historyEndDate ? formatShortDate(project.historyEndDate) : '진행 중'}
                  </Typography>
                  {durationText && <Chip label={durationText} size="small" variant="outlined" />}
                </Stack>

                {skills.length > 0 && (
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 2.5 }}>
                    {skills.map((skill, skillIdx) => (
                      <Chip key={`${skill}-${skillIdx}`} label={skill} size="small" variant="outlined" />
                    ))}
                  </Stack>
                )}

                <Divider sx={{ mb: 2.5 }} />

                <Box sx={{ wordBreak: 'break-word' }}>
                  <Viewer initialValue={project.description || '상세 설명이 없습니다.'} />
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </WepContentBox>
  );
};

export default OpenPersonal;
