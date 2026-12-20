import { Box, Button, Typography, Stack, Chip, Divider } from '@mui/material';
import PushPinIcon from '@mui/icons-material/PushPin';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloseFullscreenIcon from '@mui/icons-material/CloseFullscreen';
import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import { Viewer } from '@toast-ui/react-editor';
import '@toast-ui/editor/dist/toastui-editor-viewer.css';
import { CATEGORY_SHORT_LABELS, formatProjectDuration } from '@domain/history/utils/careerMetrics';

interface HistoryItemProps {
  id?: string;
  history: {
    id: number;
    category?: string;
    project: string;
    historyStartDate: string;
    historyEndDate?: string | null;
    subject: string;
    historySkill: string[];
    description?: string;
    pinned?: boolean;
  };
  index: number;
  totalCount: number;
  showCategoryBadge?: boolean;
  expanded: boolean;
  onToggle: (id: number) => void;
  onPrev?: () => void;
  onNext?: () => void;
  formatDate: (date?: string | null) => string;
}

const HistoryItem = ({
  id,
  history,
  index,
  totalCount,
  showCategoryBadge = false,
  expanded,
  onToggle,
  onPrev,
  onNext,
  formatDate,
}: HistoryItemProps) => {
  const skills = history.historySkill || [];
  const previewSkills = skills.slice(0, 5);
  const extraSkillCount = Math.max(0, skills.length - previewSkills.length);
  const durationText = formatProjectDuration(history.historyStartDate, history.historyEndDate);
  const slideBadge = `${String(index + 1).padStart(2, '0')} / ${String(totalCount).padStart(2, '0')}`;

  const accentGradient = history.pinned
    ? 'linear-gradient(90deg, #f59e0b 0%, #fbbf24 55%, #f97316 100%)'
    : 'linear-gradient(90deg, #4f46e5 0%, #6366f1 50%, #3b82f6 100%)';

  return (
    <Box
      id={id}
      data-history-id={history.id}
      sx={{
        width: '100%',
        height: '100%',
        minHeight: '100%',
        flexShrink: 0,
        scrollSnapAlign: expanded ? 'start' : 'center',
        scrollSnapStop: 'always',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: expanded ? 0 : { xs: 2, sm: 3, md: 4 },
        boxSizing: 'border-box',
      }}
    >
      {!expanded ? (
        /* 닫힌 상태: PPT 표지 슬라이드 */
        <Box
          role="button"
          tabIndex={0}
          aria-expanded={false}
          onClick={() => onToggle(history.id)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggle(history.id);
            }
          }}
          sx={{
            width: { xs: '100%', sm: '88%', md: '76%' },
            maxWidth: 840,
            minHeight: { xs: 320, md: 380 },
            bgcolor: '#ffffff',
            borderRadius: 4,
            border: '1px solid',
            borderColor: history.pinned ? 'rgba(245, 158, 11, 0.45)' : 'rgba(15, 23, 42, 0.08)',
            boxShadow: '0 12px 36px rgba(15, 23, 42, 0.08)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            cursor: 'pointer',
            transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.25s ease',
            '&:hover': {
              transform: 'translateY(-4px)',
              boxShadow: '0 20px 44px rgba(15, 23, 42, 0.14)',
            },
          }}
        >
          {/* 상단 컬러 액센트 바 */}
          <Box sx={{ height: 6, width: '100%', background: accentGradient, flexShrink: 0 }} />

          <Box
            sx={{
              flex: 1,
              p: { xs: 3, sm: 4.5 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 3,
            }}
          >
            {/* 상단 메타 행: 카테고리/대표 배지 + 슬라이드 번호 */}
            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {showCategoryBadge && history.category && (
                  <Chip
                    label={CATEGORY_SHORT_LABELS[history.category] || history.category}
                    size="small"
                    color="primary"
                    variant="outlined"
                    sx={{ fontWeight: 600 }}
                  />
                )}
                {history.pinned && (
                  <Chip
                    icon={<PushPinIcon sx={{ fontSize: 14 }} />}
                    label="대표 프로젝트"
                    size="small"
                    color="warning"
                  />
                )}
              </Stack>

              <Typography
                variant="caption"
                fontWeight={700}
                sx={{
                  color: 'text.secondary',
                  letterSpacing: 1,
                  px: 1.25,
                  py: 0.4,
                  borderRadius: 99,
                  bgcolor: 'rgba(15, 23, 42, 0.05)',
                  flexShrink: 0,
                }}
              >
                {slideBadge}
              </Typography>
            </Stack>

            {/* 중앙 타이포그래피 */}
            <Box sx={{ my: 'auto' }}>
              <Typography
                variant="h4"
                fontWeight={800}
                sx={{
                  mb: 1.25,
                  fontSize: { xs: '1.5rem', sm: '1.9rem', md: '2.15rem' },
                  lineHeight: 1.25,
                  letterSpacing: '-0.02em',
                  color: '#0f172a',
                  wordBreak: 'break-word',
                }}
              >
                {history.project}
              </Typography>

              {history.subject && (
                <Typography
                  variant="subtitle1"
                  sx={{
                    mb: 2,
                    color: 'text.secondary',
                    fontSize: { xs: '0.95rem', sm: '1.05rem' },
                    lineHeight: 1.5,
                    wordBreak: 'break-word',
                  }}
                >
                  {history.subject}
                </Typography>
              )}

              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="body2" fontWeight={500} color="text.secondary">
                  {formatDate(history.historyStartDate)} ~ {history.historyEndDate ? formatDate(history.historyEndDate) : '진행 중'}
                </Typography>
                {durationText && (
                  <Chip
                    label={durationText}
                    size="small"
                    variant="outlined"
                    sx={{
                      height: 24,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      borderColor: 'rgba(90, 103, 216, 0.35)',
                      color: '#4f46e5',
                    }}
                  />
                )}
              </Stack>
            </Box>

            {/* 하단 기술 스택 칩 + 상세 보기 안내 */}
            <Box>
              <Divider sx={{ mb: 2 }} />
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={1.5}
              >
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {previewSkills.map((skill, idx) => (
                    <Chip
                      key={`${skill}-${idx}`}
                      label={skill}
                      size="small"
                      sx={{
                        bgcolor: 'rgba(79, 70, 229, 0.08)',
                        color: '#4338ca',
                        fontWeight: 600,
                        fontSize: '0.75rem',
                      }}
                    />
                  ))}
                  {extraSkillCount > 0 && (
                    <Chip label={`+${extraSkillCount}`} size="small" variant="outlined" sx={{ fontSize: '0.75rem' }} />
                  )}
                </Stack>

                <Stack
                  direction="row"
                  spacing={0.5}
                  alignItems="center"
                  sx={{ color: 'primary.main', flexShrink: 0, ml: { sm: 'auto' } }}
                >
                  <Typography variant="caption" fontWeight={700}>
                    클릭하여 상세 보기
                  </Typography>
                  <OpenInFullIcon sx={{ fontSize: 15 }} />
                </Stack>
              </Stack>
            </Box>
          </Box>
        </Box>
      ) : (
        /* 펼친 상태: 뷰포트 전체를 꽉 채우는 PPT 풀스크린 슬라이드 */
        <Box
          sx={{
            width: '100%',
            height: '100%',
            minHeight: '100%',
            maxHeight: '100%',
            borderRadius: 0,
            bgcolor: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* 상단 컬러 액센트 바 */}
          <Box sx={{ height: 4, width: '100%', background: accentGradient, flexShrink: 0 }} />

          {/* 고정 상단 슬라이드 헤더 */}
          <Box
            sx={{
              flexShrink: 0,
              px: { xs: 2.5, sm: 5 },
              py: { xs: 2, sm: 2.5 },
              bgcolor: '#fafbff',
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
              <Box
                role="button"
                tabIndex={0}
                aria-expanded
                onClick={() => onToggle(history.id)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggle(history.id);
                  }
                }}
                sx={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
              >
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                  {showCategoryBadge && history.category && (
                    <Chip
                      label={CATEGORY_SHORT_LABELS[history.category] || history.category}
                      size="small"
                      color="primary"
                      variant="outlined"
                      sx={{ fontWeight: 600 }}
                    />
                  )}
                  {history.pinned && (
                    <Chip
                      icon={<PushPinIcon sx={{ fontSize: 14 }} />}
                      label="대표 프로젝트"
                      size="small"
                      color="warning"
                    />
                  )}
                  <Typography
                    variant="caption"
                    fontWeight={700}
                    sx={{
                      color: 'text.secondary',
                      letterSpacing: 0.8,
                      px: 1,
                      py: 0.25,
                      borderRadius: 99,
                      bgcolor: 'rgba(15, 23, 42, 0.06)',
                    }}
                  >
                    {slideBadge}
                  </Typography>
                </Stack>

                <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5, color: '#0f172a', wordBreak: 'break-word' }}>
                  {history.project}
                </Typography>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0.5, sm: 2 }} alignItems={{ sm: 'center' }}>
                  {history.subject && (
                    <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-word' }}>
                      {history.subject}
                    </Typography>
                  )}
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    <Typography variant="caption" fontWeight={600} color="text.secondary">
                      {formatDate(history.historyStartDate)} ~ {history.historyEndDate ? formatDate(history.historyEndDate) : '진행 중'}
                    </Typography>
                    {durationText && (
                      <Chip label={durationText} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                    )}
                  </Stack>
                </Stack>
              </Box>

              <Button
                variant="outlined"
                size="small"
                startIcon={<CloseFullscreenIcon fontSize="small" />}
                onClick={() => onToggle(history.id)}
                sx={{ flexShrink: 0, textTransform: 'none', borderRadius: 2 }}
              >
                닫기
              </Button>
            </Stack>
          </Box>

          {/* 중앙 스크롤 본문 영역 (텍스트 드래그·복사 자유) */}
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              px: { xs: 2.5, sm: 5, md: 6 },
              py: { xs: 2.5, sm: 3.5 },
              userSelect: 'text',
              wordBreak: 'break-word',
            }}
          >
            <Box sx={{ maxWidth: 960, mx: 'auto' }}>
              {skills.length > 0 && (
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2.5 }}>
                  {skills.map((skill, idx) => (
                    <Chip
                      key={`${skill}-${idx}`}
                      label={skill}
                      size="small"
                      sx={{
                        bgcolor: 'rgba(79, 70, 229, 0.08)',
                        color: '#4338ca',
                        fontWeight: 600,
                      }}
                    />
                  ))}
                </Stack>
              )}
              <Divider sx={{ mb: 3 }} />
              <Viewer initialValue={history.description || '설명이 없습니다.'} />
            </Box>
          </Box>

          {/* 하단 PPT 네비게이션 푸터 */}
          <Box
            sx={{
              flexShrink: 0,
              px: { xs: 2, sm: 5 },
              py: 1.5,
              bgcolor: '#fafbfc',
              borderTop: '1px solid',
              borderColor: 'divider',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Button
              size="small"
              startIcon={<ArrowBackIcon />}
              disabled={index <= 0 || !onPrev}
              onClick={onPrev}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              이전 프로젝트
            </Button>

            <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ letterSpacing: 0.8 }}>
              {index + 1} / {totalCount}
            </Typography>

            <Button
              size="small"
              endIcon={<ArrowForwardIcon />}
              disabled={index >= totalCount - 1 || !onNext}
              onClick={onNext}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              다음 프로젝트
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default HistoryItem;
