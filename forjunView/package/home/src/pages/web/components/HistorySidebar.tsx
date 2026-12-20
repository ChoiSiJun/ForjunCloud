// TimelineSidebar.tsx
import { Box, Chip, Stack, Typography } from '@mui/material';

interface TimelineSidebarProps {
  historyList: { id: number; project: string; year?: string }[];
  activeId: number | null;
  onClick: (id: number) => void;
}

const TimelineSidebar = ({ historyList, activeId, onClick }: TimelineSidebarProps) => {
  return (
    <>
      {/* 모바일 상단 가로 스크롤 칩 네비게이션 */}
      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          width: '100%',
          overflowX: 'auto',
          px: 2,
          py: 1.25,
          bgcolor: '#ffffff',
          borderBottom: '1px solid',
          borderColor: 'divider',
          flexShrink: 0,
          alignItems: 'center',
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'nowrap' }}>
          {historyList.map((item, index) => {
            const isActive = activeId === item.id;
            const prevYear = index > 0 ? historyList[index - 1].year : undefined;
            const showYear = Boolean(item.year && item.year !== prevYear);

            return (
              <Stack key={item.id} direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
                {showYear && (
                  <Typography
                    variant="caption"
                    fontWeight={700}
                    color="primary.main"
                    sx={{
                      px: 0.75,
                      py: 0.25,
                      borderRadius: 1,
                      bgcolor: 'rgba(90, 103, 216, 0.08)',
                      flexShrink: 0,
                    }}
                  >
                    {item.year}
                  </Typography>
                )}
                <Chip
                  label={item.project}
                  size="small"
                  color={isActive ? 'primary' : 'default'}
                  variant={isActive ? 'filled' : 'outlined'}
                  onClick={() => onClick(item.id)}
                  sx={{ flexShrink: 0 }}
                />
              </Stack>
            );
          })}
        </Stack>
      </Box>

      {/* 데스크톱 좌측 타임라인 사이드바 */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          width: 248,
          flexShrink: 0,
          p: 2.5,
          flexDirection: 'column',
          alignItems: 'flex-start',
          bgcolor: '#ffffff',
          borderRight: '1px solid',
          borderColor: 'divider',
          overflowY: 'auto',
        }}
      >
        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ mb: 2, letterSpacing: 0.8 }}>
          TIMELINE
        </Typography>

        <Box sx={{ position: 'relative', width: '100%' }}>
          {historyList.map((item, index) => {
            const isActive = activeId === item.id;
            const isLast = index === historyList.length - 1;
            const prevYear = index > 0 ? historyList[index - 1].year : undefined;
            const nextYear = !isLast ? historyList[index + 1].year : undefined;
            const showYearDivider = Boolean(item.year && item.year !== prevYear);
            const connectToNext = !isLast && nextYear === item.year;

            return (
              <Box key={item.id} sx={{ width: '100%' }}>
                {/* 연도 구분 헤더 (연도 라벨 + 수평선) */}
                {showYearDivider && (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      mt: index === 0 ? 0 : 2.5,
                      mb: 1.5,
                      width: '100%',
                    }}
                  >
                    <Typography
                      variant="caption"
                      fontWeight={700}
                      color="primary.main"
                      sx={{
                        px: 0.9,
                        py: 0.2,
                        borderRadius: 1,
                        bgcolor: 'rgba(90, 103, 216, 0.08)',
                        letterSpacing: 0.4,
                        flexShrink: 0,
                      }}
                    >
                      {item.year}
                    </Typography>
                    <Box sx={{ flex: 1, height: '1px', bgcolor: 'divider' }} />
                  </Box>
                )}

                {/* 타임라인 항목 */}
                <Box
                  onClick={() => onClick(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onClick(item.id);
                    }
                  }}
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    cursor: 'pointer',
                    position: 'relative',
                    pb: connectToNext ? 2.25 : 0.75,
                    pl: 0.25,
                    borderRadius: 1.5,
                  }}
                >
                  {/* 같은 연도 그룹 내 세로 연결선 */}
                  {connectToNext && (
                    <Box
                      sx={{
                        position: 'absolute',
                        left: 7,
                        top: 15,
                        bottom: -4,
                        width: 2,
                        bgcolor: 'divider',
                      }}
                    />
                  )}

                  {/* 타임라인 점 */}
                  <Box
                    sx={{
                      width: 12,
                      height: 12,
                      mt: 0.45,
                      borderRadius: '50%',
                      bgcolor: isActive ? 'primary.main' : '#cbd5e1',
                      boxShadow: isActive ? '0 0 0 4px rgba(90, 103, 216, 0.18)' : 'none',
                      flexShrink: 0,
                      mr: 1.5,
                      zIndex: 1,
                      transition: 'all 0.2s ease',
                    }}
                  />

                  {/* 프로젝트명 */}
                  <Typography
                    variant="body2"
                    sx={{
                      color: isActive ? 'primary.main' : 'text.secondary',
                      fontWeight: isActive ? 700 : 400,
                      lineHeight: 1.45,
                      wordBreak: 'break-word',
                      transition: 'color 0.2s ease',
                      '&:hover': {
                        color: 'primary.main',
                      },
                    }}
                  >
                    {item.project}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
    </>
  );
};

export default TimelineSidebar;
