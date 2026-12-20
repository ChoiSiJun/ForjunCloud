import SjButton from '@common/ui/elements/button/SjButton';
import SjText from '@common/ui/elements/text/SjText';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PushPinIcon from '@mui/icons-material/PushPin';
import LockIcon from '@mui/icons-material/Lock';
import SearchIcon from '@mui/icons-material/Search';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import AddIcon from '@mui/icons-material/Add';
import { useAppDispatch, useAppSelector } from '@store/ReduxHooks';
import { confirmDialogOpen } from '@store/slice/ConfirmDialogSlice';
import { modalOpen } from '@store/slice/ModalSlice';
import useHistory from '@domain/history/hooks/useHistory';
import { HistoryCategoryFilter } from '@domain/history/History';
import {
  CATEGORY_LABELS,
  CATEGORY_SHORT_LABELS,
  formatProjectDuration,
  getTopSkillsFromHistories,
} from '@domain/history/utils/careerMetrics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import Register from '@domain/history/components/Register';
import '@toast-ui/editor/dist/toastui-editor-viewer.css'; // 뷰어 전용 CSS
import { Viewer } from '@toast-ui/react-editor';

interface HistoryListProps {
  category: HistoryCategoryFilter;
}

type SortOrder = 'latest' | 'oldest';
type VisibilityFilter = 'all' | 'public' | 'private';

const HistoryList = ({ category }: HistoryListProps) => {
  /** Redux */
  const dispatch = useAppDispatch();
  const userId = useAppSelector(state => state.Auth.userId);

  /** Hook */
  const { historyList, isLoading, isError, refetch, insertHistory, updateHistory, deleteHistory, formatDate } = useHistory(category);

  /** 확장 상태 & 필터 상태 */
  const [searchParams] = useSearchParams();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('latest');
  const [selectedSkill, setSelectedSkill] = useState<string>('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');
  const appliedHistoryIdRef = useRef<number | null>(null);

  const requestedHistoryId = Number(searchParams.get('historyId') || 0);

  useEffect(() => {
    if (!requestedHistoryId || appliedHistoryIdRef.current === requestedHistoryId) return;
    const matched = historyList.find(item => Number(item.id) === requestedHistoryId);
    if (matched) {
      appliedHistoryIdRef.current = requestedHistoryId;
      setExpandedId(Number(matched.id));
      requestAnimationFrame(() => {
        document.getElementById(`manage-history-${matched.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }, [historyList, requestedHistoryId]);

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

  /** 등록 버튼 클릭 핸들러 */
  const openRegister = () => {
    dispatch(modalOpen(<Register onClick={insertHistory} catagory={category} />));
  };

  /** 수정 버튼 클릭 핸들러 (확인 다이얼로그 없이 바로 수정 모달 오픈) */
  const openUpdate = (id: number) => {
    dispatch(modalOpen(<Register onClick={updateHistory} catagory={category} id={id} />));
  };

  const toggleExpand = (id: number) => {
    setExpandedId(prev => (prev === id ? null : id));
  };

  /** 요약 지표 */
  const pinnedCount = useMemo(() => historyList.filter(item => item.pinned).length, [historyList]);
  const topSkills = useMemo(() => getTopSkillsFromHistories(historyList, 5), [historyList]);
  const allSkills = useMemo(() => {
    const set = new Set<string>();
    historyList.forEach(item => {
      (item.historySkill || []).forEach(skill => {
        if (skill.trim()) set.add(skill.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [historyList]);

  /** 필터링 및 정렬 */
  const filteredHistories = useMemo(() => {
    const keyword = searchKeyword.trim().toLowerCase();

    return [...historyList]
      .filter(item => {
        const itemIsPublic = item.isPublic !== false;
        if (visibilityFilter === 'public' && !itemIsPublic) return false;
        if (visibilityFilter === 'private' && itemIsPublic) return false;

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
      })
      .sort((a, b) => {
        // 대표 프로젝트(pinned) 항상 우선
        const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
        if (pinDiff !== 0) return pinDiff;

        const aTime = a.historyStartDate ? new Date(a.historyStartDate).getTime() : 0;
        const bTime = b.historyStartDate ? new Date(b.historyStartDate).getTime() : 0;
        return sortOrder === 'latest' ? bTime - aTime : aTime - bTime;
      });
  }, [historyList, searchKeyword, selectedSkill, visibilityFilter, sortOrder]);

  const hasActiveFilter = Boolean(searchKeyword.trim() || selectedSkill !== 'ALL' || visibilityFilter !== 'all');

  const resetFilters = () => {
    setSearchKeyword('');
    setSelectedSkill('ALL');
    setVisibilityFilter('all');
    setSortOrder('latest');
  };

  return (
    <Box
      p={{ xs: 2, sm: 3 }}
      sx={{
        maxWidth: '100%',
        width: '100%',
        overflowX: 'hidden',
        bgcolor: 'background.default',
      }}
    >
      {/* 상단 제목 + 공유/등록 버튼 영역 */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
        mb={2.5}
      >
        <SjText renderType="title" text={CATEGORY_LABELS[category] || `${category} History`} />
        <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
          {hasValidUserId && (
            <>
              <Button variant="outlined" size="small" startIcon={<OpenInNewIcon />} onClick={handleOpenPublicProfile}>
                공개 프로필 보기
              </Button>
              <Button variant="outlined" size="small" startIcon={<ContentCopyIcon />} onClick={handleCopyPublicLink}>
                링크 복사
              </Button>
            </>
          )}
          <SjButton ButtonType="input" buttonName="등록" onClick={openRegister} />
        </Stack>
      </Stack>

      {/* 요약 지표 카드 */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              총 프로젝트
            </Typography>
            <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
              {historyList.length}건
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={6} md={3}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              대표 프로젝트
            </Typography>
            <Typography variant="h5" fontWeight={700} color="warning.dark" sx={{ mt: 0.5 }}>
              {pinnedCount}건
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, height: '100%' }}>
            <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 1 }}>
              주력 기술 Top 5
            </Typography>
            {topSkills.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                등록된 기술 스택이 없습니다.
              </Typography>
            ) : (
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {topSkills.map(({ skill, count }) => (
                  <Chip
                    key={skill}
                    label={`${skill} (${count})`}
                    size="small"
                    color={selectedSkill === skill ? 'primary' : 'default'}
                    variant={selectedSkill === skill ? 'filled' : 'outlined'}
                    onClick={() => setSelectedSkill(prev => (prev === skill ? 'ALL' : skill))}
                  />
                ))}
              </Stack>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* 필터 툴바 */}
      <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 2.5 }}>
        <Grid container spacing={1.5} alignItems="center">
          <Grid item xs={12} md={4}>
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
          </Grid>
          <Grid item xs={12} sm={4} md={2.5}>
            <FormControl fullWidth size="small">
              <InputLabel>정렬</InputLabel>
              <Select label="정렬" value={sortOrder} onChange={e => setSortOrder(e.target.value as SortOrder)}>
                <MenuItem value="latest">최신순</MenuItem>
                <MenuItem value="oldest">오래된순</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={4} md={3}>
            <FormControl fullWidth size="small">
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
          </Grid>
          <Grid item xs={12} sm={4} md={2.5}>
            <FormControl fullWidth size="small">
              <InputLabel>공개 상태</InputLabel>
              <Select
                label="공개 상태"
                value={visibilityFilter}
                onChange={e => setVisibilityFilter(e.target.value as VisibilityFilter)}
              >
                <MenuItem value="all">전체</MenuItem>
                <MenuItem value="public">공개</MenuItem>
                <MenuItem value="private">비공개</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* 로딩 / 오류 / 빈 상태 안내 */}
      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label="경력 목록 불러오는 중" />
        </Box>
      )}

      {!isLoading && isError && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" onClick={() => refetch()}>
              다시 시도
            </Button>
          }
        >
          경력 목록을 불러오지 못했습니다.
        </Alert>
      )}

      {!isLoading && !isError && historyList.length === 0 && (
        <Paper
          variant="outlined"
          sx={{
            p: 6,
            borderRadius: 3,
            textAlign: 'center',
            borderStyle: 'dashed',
          }}
        >
          <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>
            등록된 경력 이력이 없습니다.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            첫 번째 프로젝트를 등록하고 포트폴리오를 구성해보세요.
          </Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={openRegister}>
            프로젝트 등록하기
          </Button>
        </Paper>
      )}

      {!isLoading && !isError && historyList.length > 0 && filteredHistories.length === 0 && (
        <Paper variant="outlined" sx={{ p: 5, borderRadius: 3, textAlign: 'center' }}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            조건에 일치하는 프로젝트가 없습니다.
          </Typography>
          {hasActiveFilter && (
            <Button variant="outlined" size="small" onClick={resetFilters}>
              필터 초기화
            </Button>
          )}
        </Paper>
      )}

      {/* 리스트 */}
      {!isLoading &&
        !isError &&
        filteredHistories.length > 0 &&
        filteredHistories.map(history => {
          const isExpanded = expandedId === history.id;
          const skills = history.historySkill || [];
          const previewSkills = skills.slice(0, 4);
          const extraSkillCount = Math.max(0, skills.length - previewSkills.length);
          const durationText = formatProjectDuration(history.historyStartDate, history.historyEndDate);
          const isPrivate = history.isPublic === false;

          return (
            <Card
              key={history.id}
              id={`manage-history-${history.id}`}
              sx={{
                mb: 2,
                borderRadius: 3,
                boxShadow: isExpanded ? 5 : 2,
                width: '100%',
                border: history.pinned ? '1.5px solid' : '1px solid',
                borderColor: history.pinned ? 'warning.main' : 'divider',
                transition: 'box-shadow 0.25s ease',
                '&:hover': {
                  boxShadow: 5,
                },
              }}
            >
              {/* 상단 헤더 영역 (클릭 시 펼침/접힘) */}
              <CardContent
                onClick={() => toggleExpand(history.id)}
                role="button"
                tabIndex={0}
                aria-expanded={isExpanded}
                onKeyDown={e => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleExpand(history.id);
                  }
                }}
                sx={{
                  px: { xs: 2, sm: 3 },
                  py: 2,
                  cursor: 'pointer',
                  '&:last-child': { pb: 2 },
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {/* 뱃지 행 */}
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                      {category === 'ALL' && (
                        <Chip
                          label={CATEGORY_SHORT_LABELS[history.category] || history.category}
                          size="small"
                          color="primary"
                          variant="outlined"
                        />
                      )}
                      {history.pinned && (
                        <Chip
                          icon={<PushPinIcon sx={{ fontSize: 14 }} />}
                          label="대표 프로젝트"
                          size="small"
                          color="warning"
                          variant="filled"
                        />
                      )}
                      {isPrivate && (
                        <Chip
                          icon={<LockIcon sx={{ fontSize: 14 }} />}
                          label="비공개"
                          size="small"
                          color="default"
                          variant="outlined"
                        />
                      )}
                    </Stack>

                    {/* 프로젝트명 & 주제 */}
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0.5, sm: 1.5 }} alignItems={{ xs: 'flex-start', sm: 'baseline' }}>
                      <Typography variant="h6" fontWeight={700} noWrap sx={{ maxWidth: '100%' }}>
                        {history.project}
                      </Typography>
                      {history.subject && (
                        <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: '100%' }}>
                          {history.subject}
                        </Typography>
                      )}
                    </Stack>

                    {/* 기간 */}
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mt: 0.75 }}>
                      <Typography variant="body2" color="text.secondary">
                        {formatDate(history.historyStartDate)} ~ {history.historyEndDate ? formatDate(history.historyEndDate) : '진행 중'}
                      </Typography>
                      {durationText && (
                        <Chip label={durationText} size="small" variant="outlined" sx={{ height: 22, fontSize: '0.72rem' }} />
                      )}
                    </Stack>

                    {/* 접힌 상태 기술 스택 미리보기 */}
                    {!isExpanded && previewSkills.length > 0 && (
                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
                        {previewSkills.map((skill, idx) => (
                          <Chip
                            key={`${skill}-${idx}`}
                            label={skill}
                            size="small"
                            sx={{ bgcolor: 'action.hover', fontSize: '0.75rem' }}
                          />
                        ))}
                        {extraSkillCount > 0 && (
                          <Chip
                            label={`+${extraSkillCount}`}
                            size="small"
                            variant="outlined"
                            sx={{ fontSize: '0.75rem' }}
                          />
                        )}
                      </Stack>
                    )}
                  </Box>

                  {/* 액션 버튼 & 펼침 아이콘 */}
                  <Stack
                    direction="row"
                    spacing={0.5}
                    alignItems="center"
                    flexShrink={0}
                    onClick={e => e.stopPropagation()}
                    onKeyDown={e => e.stopPropagation()}
                  >
                    <SjButton
                      ButtonType="confirm"
                      buttonName="수정"
                      onClick={e => {
                        e.stopPropagation();
                        openUpdate(history.id);
                      }}
                    />
                    <SjButton
                      ButtonType="delete"
                      buttonName="삭제"
                      onClick={e => {
                        e.stopPropagation();
                        dispatch(
                          confirmDialogOpen({
                            title: '삭제 확인',
                            message: '정말로 이 항목을 삭제하시겠습니까?',
                            confirmText: '삭제',
                            cancelText: '취소',
                            onConfirm: () => {
                              deleteHistory({ id: history.id });
                            },
                          }),
                        );
                      }}
                    />
                    <IconButton
                      size="small"
                      aria-label={isExpanded ? '접기' : '펼치기'}
                      onClick={() => toggleExpand(history.id)}
                      sx={{
                        transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.25s ease',
                      }}
                    >
                      <ExpandMoreIcon />
                    </IconButton>
                  </Stack>
                </Stack>
              </CardContent>

              {/* 상세 내용 */}
              <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                <Box
                  sx={{
                    px: { xs: 2, sm: 3 },
                    pb: 3,
                    pt: 2,
                    bgcolor: 'background.paper',
                    borderTop: '1px solid',
                    borderColor: 'divider',
                    width: '100%',
                    wordBreak: 'break-word',
                  }}
                >
                  {skills.length > 0 && (
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                      {skills.map((skill, idx) => (
                        <Chip
                          key={`${skill}-${idx}`}
                          label={skill}
                          size="small"
                          variant="outlined"
                          color="primary"
                          sx={{ fontWeight: 600 }}
                        />
                      ))}
                    </Stack>
                  )}

                  <Divider sx={{ mb: 2 }} />
                  <Viewer initialValue={history.description || '설명이 없습니다.'} />
                </Box>
              </Collapse>
            </Card>
          );
        })}
    </Box>
  );
};

export default HistoryList;
