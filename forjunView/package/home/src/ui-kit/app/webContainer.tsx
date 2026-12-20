// WebContainer.tsx
import { useState, useEffect, useRef, useMemo } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import { Outlet, useNavigate, useParams, useLocation } from 'react-router-dom';
import { appTheme } from '@ui-kit/app/themes/appTheme';
import { usePublicHistorySummary } from '@domain/history/hooks/usePublicHistory';

type ProfileTab = 'PERSONAL' | 'ALL' | 'SI' | 'SM' | 'RND' | 'TOY';

export default function WebContainer() {
  const { userId } = useParams();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<ProfileTab>('PERSONAL');
  const navigate = useNavigate();
  const blogScrollRef = useRef<HTMLDivElement>(null);
  const isBlog = /^\/web\/[^/]+\/blog(?:\/|$)/.test(location.pathname);

  // 현재 경로가 /forjun/web으로 시작하는지 확인
  const basePath = location.pathname.startsWith('/forjun/web') ? '/forjun/web' : '/web';

  // 공개 프로필 영역일 때만 전체 이력 건수를 조용히 조회하여 탭 뱃지로 표시
  const { data: allPublicHistories } = usePublicHistorySummary(isBlog ? undefined : userId);

  const categoryCounts = useMemo(() => {
    const list = allPublicHistories || [];
    const counts: Record<'ALL' | 'SI' | 'SM' | 'RND' | 'TOY', number> = {
      ALL: list.length,
      SI: 0,
      SM: 0,
      RND: 0,
      TOY: 0,
    };
    list.forEach(item => {
      const cat = (item.category || '').toUpperCase();
      if (cat === 'SI' || cat === 'SM' || cat === 'RND' || cat === 'TOY') {
        counts[cat] += 1;
      }
    });
    return counts;
  }, [allPublicHistories]);

  useEffect(() => {
    if (location.pathname.includes('/history/all')) {
      setActiveTab('ALL');
    } else if (location.pathname.includes('/history/si')) {
      setActiveTab('SI');
    } else if (location.pathname.includes('/history/sm')) {
      setActiveTab('SM');
    } else if (location.pathname.includes('/history/rnd')) {
      setActiveTab('RND');
    } else if (location.pathname.includes('/history/toy')) {
      setActiveTab('TOY');
    } else {
      setActiveTab('PERSONAL');
    }
  }, [location.pathname]);

  useEffect(() => {
    if (isBlog) blogScrollRef.current?.scrollTo({ top: 0 });
  }, [isBlog, location.pathname]);

  if (isBlog) {
    return (
      <ThemeProvider theme={appTheme}>
        <CssBaseline />
        <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper' }}>
          <Box ref={blogScrollRef} sx={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
            <Outlet />
          </Box>
        </Box>
      </ThemeProvider>
    );
  }

  const tabs: Array<{ key: ProfileTab; label: string; path: string; count?: number }> = [
    { key: 'PERSONAL', label: '프로필', path: `${basePath}/${userId}/profile/personal` },
    { key: 'ALL', label: '전체 이력', path: `${basePath}/${userId}/profile/history/all`, count: categoryCounts.ALL },
    { key: 'SI', label: 'SI', path: `${basePath}/${userId}/profile/history/si`, count: categoryCounts.SI },
    { key: 'SM', label: 'SM', path: `${basePath}/${userId}/profile/history/sm`, count: categoryCounts.SM },
    { key: 'RND', label: 'R&D', path: `${basePath}/${userId}/profile/history/rnd`, count: categoryCounts.RND },
    { key: 'TOY', label: 'Toy', path: `${basePath}/${userId}/profile/history/toy`, count: categoryCounts.TOY },
  ];

  const hasCountData = Array.isArray(allPublicHistories);

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <Box
        sx={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: '#f7f8fa',
          '@media print': {
            display: 'block',
            height: 'auto',
            overflow: 'visible',
            bgcolor: '#ffffff',
          },
        }}
      >
        {/* 상단 메뉴 */}
        <Box
          sx={{
            height: 64,
            flexShrink: 0,
            overflowX: 'auto',
            px: { xs: 1.5, sm: 4 },
            bgcolor: 'rgba(255,255,255,0.98)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            borderBottom: '1px solid rgba(0,0,0,0.06)',
            position: 'sticky',
            top: 0,
            zIndex: 1000,
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            '@media print': {
              display: 'none',
            },
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            sx={{
              position: 'relative',
              bgcolor: 'rgba(0,0,0,0.02)',
              borderRadius: 3,
              p: 0.5,
              display: 'inline-flex',
            }}
          >
            {tabs.map(tab => {
              const isActive = activeTab === tab.key;
              return (
                <Button
                  key={tab.key}
                  onClick={() => {
                    setActiveTab(tab.key);
                    navigate(tab.path);
                  }}
                  sx={{
                    color: isActive ? '#5a67d8' : '#6b7280',
                    fontWeight: isActive ? 600 : 500,
                    px: { xs: 1.75, sm: 2.5 },
                    py: 1,
                    flexShrink: 0,
                    borderRadius: 2.5,
                    textTransform: 'none',
                    fontSize: '0.875rem',
                    whiteSpace: 'nowrap',
                    backgroundColor: isActive ? 'rgba(102, 126, 234, 0.12)' : 'transparent',
                    boxShadow: isActive ? '0 2px 8px rgba(102, 126, 234, 0.15)' : 'none',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    '&:hover': {
                      bgcolor: 'rgba(102, 126, 234, 0.12)',
                      color: '#5a67d8',
                    },
                  }}
                >
                  <span>{tab.label}</span>
                  {hasCountData && typeof tab.count === 'number' && (
                    <Chip
                      label={tab.count}
                      size="small"
                      sx={{
                        ml: 0.75,
                        height: 20,
                        minWidth: 20,
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        bgcolor: isActive ? 'rgba(90, 103, 216, 0.18)' : 'rgba(107, 114, 128, 0.12)',
                        color: isActive ? '#5a67d8' : '#6b7280',
                        '& .MuiChip-label': { px: 0.75 },
                      }}
                    />
                  )}
                </Button>
              );
            })}
            <Button
              onClick={() => navigate(`/web/${encodeURIComponent(userId ?? '')}/blog`)}
              sx={{
                color: '#6b7280',
                fontWeight: 500,
                px: { xs: 1.75, sm: 2.5 },
                py: 1,
                flexShrink: 0,
                borderRadius: 2.5,
                textTransform: 'none',
                fontSize: '0.875rem',
                whiteSpace: 'nowrap',
                '&:hover': {
                  bgcolor: 'rgba(102, 126, 234, 0.12)',
                  color: '#5a67d8',
                },
              }}
            >
              블로그
            </Button>
          </Stack>
        </Box>

        {/* 내용 영역 */}
        <Box
          sx={{
            flex: 1,
            overflowY: 'auto',
            '@media print': {
              display: 'block',
              height: 'auto',
              overflow: 'visible',
            },
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </ThemeProvider>
  );
}
