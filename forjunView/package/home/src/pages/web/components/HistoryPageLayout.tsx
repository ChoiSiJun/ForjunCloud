import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import usePublicHistory from '@domain/history/hooks/usePublicHistory';
import { HistoryCategoryFilter } from '@domain/history/History';
import useRecordPublicPageView from '@domain/pageview/hooks/useRecordPublicPageView';
import { useParams, useSearchParams } from 'react-router-dom';
import HistoryItem from '@pages/web/components/HistoryItem';
import WepContentBox from '@pages/web/components/WebContentBox';
import TimelineSidebar from '@pages/web/components/HistorySidebar';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';

const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString();
};

const extractYear = (dateStr?: string | null): string | undefined => {
  if (!dateStr) return undefined;
  const match = dateStr.match(/^(\d{4})/);
  return match ? match[1] : undefined;
};

interface HistoryPageLayoutProps {
  category: HistoryCategoryFilter;
}

export const HistoryPageLayout: React.FC<HistoryPageLayoutProps> = ({ category }) => {
  const { userId } = useParams();
  const [searchParams] = useSearchParams();
  const { data, isLoading, isError, isFetching, isFetchedAfterMount, refetch } = usePublicHistory({ category, userId });
  const historyList = useMemo(() => data || [], [data]);

  const recordCategory = category === 'ALL' ? 'SI' : category;
  useRecordPublicPageView(
    userId,
    recordCategory,
    category !== 'ALL' && isFetchedAfterMount && !isError && historyList.length > 0,
  );

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [visibleId, setVisibleId] = useState<number | null>(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedSkill, setSelectedSkill] = useState<string>('ALL');
  const contentRef = useRef<HTMLDivElement>(null);
  const appliedHistoryIdRef = useRef<number | null>(null);
  const programmaticScrollLockRef = useRef(false);
  const scrollLockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollLockTimerRef.current !== null) {
        window.clearTimeout(scrollLockTimerRef.current);
      }
    };
  }, []);

  const requestedHistoryId = Number(searchParams.get('historyId') || 0);

  const allSkills = useMemo(() => {
    const set = new Set<string>();
    historyList.forEach(item => {
      (item.historySkill || []).forEach(skill => {
        if (skill.trim()) set.add(skill.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [historyList]);

  const filteredHistories = useMemo(() => {
    const keyword = searchKeyword.trim().toLowerCase();
    return historyList.filter(item => {
      if (selectedSkill !== 'ALL') {
        const skills = (item.historySkill || []).map(s => s.trim().toLowerCase());
        if (!skills.includes(selectedSkill.toLowerCase())) return false;
      }
      if (keyword) {
        const inProject = (item.project || '').toLowerCase().includes(keyword);
        const inSubject = (item.subject || '').toLowerCase().includes(keyword);
        const inDesc = (item.description || '').toLowerCase().includes(keyword);
        const inSkills = (item.historySkill || []).some(s => s.toLowerCase().includes(keyword));
        if (!inProject && !inSubject && !inDesc && !inSkills) return false;
      }
      return true;
    });
  }, [historyList, searchKeyword, selectedSkill]);

  const scrollToSlideElement = useCallback((id: number, behavior: ScrollBehavior = 'smooth') => {
    programmaticScrollLockRef.current = true;
    if (scrollLockTimerRef.current !== null) {
      window.clearTimeout(scrollLockTimerRef.current);
    }
    scrollLockTimerRef.current = window.setTimeout(() => {
      programmaticScrollLockRef.current = false;
      scrollLockTimerRef.current = null;
    }, 450);

    requestAnimationFrame(() => {
      const container = contentRef.current;
      const target = document.getElementById(`history-${id}`);
      if (container && target) {
        const top = container.scrollTop + target.getBoundingClientRect().top - container.getBoundingClientRect().top;
        container.scrollTo({ top: Math.max(0, top), behavior });
      }
    });
  }, []);

  // URL 쿼리 historyId 자동 펼침 + 스크롤
  useEffect(() => {
    if (!requestedHistoryId || appliedHistoryIdRef.current === requestedHistoryId) return;
    const matched = historyList.find(item => Number(item.id) === requestedHistoryId);
    if (matched) {
      const targetId = Number(matched.id);
      appliedHistoryIdRef.current = requestedHistoryId;
      setExpandedId(targetId);
      setVisibleId(targetId);
      scrollToSlideElement(targetId, 'auto');
    }
  }, [historyList, requestedHistoryId, scrollToSlideElement]);

  // 스크롤 위치 기반 현재 뷰포트 슬라이드 추적 (IntersectionObserver)
  useEffect(() => {
    const container = contentRef.current;
    if (!container || filteredHistories.length === 0) return undefined;

    setVisibleId(prev => {
      if (prev && filteredHistories.some(item => Number(item.id) === prev)) return prev;
      return Number(filteredHistories[0].id);
    });

    const observer = new IntersectionObserver(
      entries => {
        if (programmaticScrollLockRef.current) return;

        const mostVisible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (mostVisible) {
          const rawId = mostVisible.target.getAttribute('data-history-id');
          if (rawId) {
            const nextId = Number(rawId);
            setVisibleId(nextId);
            setExpandedId(prev => (prev !== null && prev !== nextId ? null : prev));
          }
        }
      },
      {
        root: container,
        threshold: [0.5, 0.75],
      },
    );

    const slideNodes = container.querySelectorAll('[data-history-id]');
    slideNodes.forEach(node => observer.observe(node));

    return () => observer.disconnect();
  }, [filteredHistories]);

  const toggleExpand = useCallback(
    (id: number) => {
      const next = expandedId === id ? null : id;
      setExpandedId(next);
      setVisibleId(id);
      if (next !== null) {
        scrollToSlideElement(next, 'smooth');
      }
    },
    [expandedId, scrollToSlideElement],
  );

  const navigateToSlide = useCallback(
    (id: number) => {
      setExpandedId(id);
      setVisibleId(id);
      scrollToSlideElement(id, 'smooth');
    },
    [scrollToSlideElement],
  );

  if (isLoading || isError || historyList.length === 0) {
    return (
      <Box sx={{ display: 'flex', minHeight: '100%', justifyContent: 'center', alignItems: 'center', p: 2 }}>
        {isLoading && <CircularProgress aria-label="경력 불러오는 중" />}
        {isError && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" disabled={isFetching} onClick={() => refetch()}>
                다시 시도
              </Button>
            }
          >
            경력을 불러오지 못했습니다.
          </Alert>
        )}
        {!isLoading && !isError && <Typography color="text.secondary">이 분류에 공개된 경력이 없습니다.</Typography>}
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, height: '100%', overflow: 'hidden' }}>
      {/* 모바일 상단 칩 / 데스크톱 좌측 연도 수평선 타임라인 사이드바 */}
      <TimelineSidebar
        historyList={filteredHistories.map(h => ({
          id: Number(h.id),
          project: h.project,
          year: extractYear(h.historyStartDate),
        }))}
        activeId={visibleId ?? expandedId}
        onClick={navigateToSlide}
      />

      {/* 우측 영역: 상단 고정 컴팩트 필터 툴바 + 순수 스크롤 스냅 슬라이드 컨테이너 */}
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* 고정 컴팩트 필터 툴바 */}
        <Box
          sx={{
            flexShrink: 0,
            px: { xs: 2, sm: 3 },
            py: 1.25,
            bgcolor: '#ffffff',
            borderBottom: '1px solid',
            borderColor: 'divider',
            zIndex: 2,
          }}
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ xs: 'stretch', sm: 'center' }}>
            <TextField
              fullWidth
              size="small"
              placeholder="프로젝트, 주제, 기술 스택 검색..."
              value={searchKeyword}
              onChange={e => setSearchKeyword(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
              }}
            />
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 170 } }}>
              <InputLabel>기술 스택</InputLabel>
              <Select label="기술 스택" value={selectedSkill} onChange={e => setSelectedSkill(e.target.value)}>
                <MenuItem value="ALL">전체 기술</MenuItem>
                {allSkills.map(skill => (
                  <MenuItem key={skill} value={skill}>
                    {skill}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Typography
              variant="caption"
              color="text.secondary"
              fontWeight={600}
              sx={{ whiteSpace: 'nowrap', textAlign: { xs: 'right', sm: 'left' } }}
            >
              총 {filteredHistories.length}건
            </Typography>
          </Stack>
        </Box>

        {/* 순수 스크롤 스냅 컨테이너 (오직 HistoryItem 슬라이드만 렌더링) */}
        <WepContentBox color="#000" bgColor="#f0f2f5" ref={contentRef} snap noPadding>
          {filteredHistories.length === 0 ? (
            <Box
              sx={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                p: 3,
              }}
            >
              <Paper
                elevation={0}
                sx={{
                  width: '100%',
                  maxWidth: 480,
                  p: 5,
                  borderRadius: 3,
                  textAlign: 'center',
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Typography color="text.secondary" sx={{ mb: 2 }}>
                  검색 조건에 해당하는 경력이 없습니다.
                </Typography>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => {
                    setSearchKeyword('');
                    setSelectedSkill('ALL');
                  }}
                >
                  필터 초기화
                </Button>
              </Paper>
            </Box>
          ) : (
            filteredHistories.map((history, idx) => (
              <HistoryItem
                key={history.id}
                id={`history-${history.id}`}
                history={history}
                index={idx}
                totalCount={filteredHistories.length}
                showCategoryBadge={category === 'ALL'}
                expanded={expandedId === history.id}
                onToggle={toggleExpand}
                onPrev={idx > 0 ? () => navigateToSlide(Number(filteredHistories[idx - 1].id)) : undefined}
                onNext={idx < filteredHistories.length - 1 ? () => navigateToSlide(Number(filteredHistories[idx + 1].id)) : undefined}
                formatDate={formatDate}
              />
            ))
          )}
        </WepContentBox>
      </Box>
    </Box>
  );
};
