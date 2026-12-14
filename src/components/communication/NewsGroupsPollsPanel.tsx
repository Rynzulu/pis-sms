import React, { useMemo, useState } from 'react';
import {
  Newspaper,
  Users,
  BarChart3,
  Plus,
  Trash2,
  Pin,
  PinOff,
  CheckCircle2,
  Lock,
  Unlock,
  MessageSquare,
  Send,
  Search,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import {
  DiscussionGroup,
  DiscussionPost,
  SchoolNewsArticle,
  SchoolNewsCategory,
  SchoolPoll,
  User,
} from '../../types';

interface NewsGroupsPollsPanelProps {
  mode: 'news_management' | 'discussion_groups' | 'polls';
  currentUser: User;
  userClassIds?: number[];
  onDataChanged?: () => void;
}

const isSafeImageUrl = (raw?: string): boolean => {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const NewsGroupsPollsPanel: React.FC<NewsGroupsPollsPanelProps> = ({
  mode,
  currentUser,
  userClassIds = [],
  onDataChanged,
}) => {
  const isStaff = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'].includes(
    currentUser.role
  );
  const isLeadership = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(
    currentUser.role
  );
  const actorName = currentUser.privileges?.full_name || currentUser.username || 'User';
  const classes = useMemo(() => dbStore.getClasses(), []);

  // =========================================================================
  // 5. NEWS MANAGEMENT
  // =========================================================================
  const [newsList, setNewsList] = useState<SchoolNewsArticle[]>(() =>
    dbStore.getSchoolNews({ role: currentUser.role, includeDrafts: isStaff })
  );
  const [newsCategoryFilter, setNewsCategoryFilter] = useState<string>('all');
  const [newsSearch, setNewsSearch] = useState('');
  const [showNewsForm, setShowNewsForm] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<SchoolNewsArticle | null>(null);
  const [confirmDeleteNewsId, setConfirmDeleteNewsId] = useState<string | null>(null);

  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState<SchoolNewsCategory>('Academic');
  const [newsAudience, setNewsAudience] = useState<SchoolNewsArticle['audience']>('everyone');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsCoverUrl, setNewsCoverUrl] = useState('');
  const [newsStatus, setNewsStatus] = useState<'published' | 'draft'>('published');
  const [newsPinned, setNewsPinned] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  const refreshNews = () => {
    setNewsList(dbStore.getSchoolNews({ role: currentUser.role, includeDrafts: isStaff }));
  };

  const handlePublishNews = (e: React.FormEvent) => {
    e.preventDefault();
    setNewsError(null);
    if (!newsTitle.trim() || !newsContent.trim()) {
      setNewsError('News headline and article body are required.');
      return;
    }
    if (newsCoverUrl.trim() && !isSafeImageUrl(newsCoverUrl)) {
      setNewsError('Cover image URL must start with https:// or http:// (or valid uploaded image data).');
      return;
    }
    const created = dbStore.addSchoolNewsArticle({
      title: newsTitle.trim(),
      summary: newsSummary.trim() || newsContent.trim().slice(0, 140),
      content: newsContent.trim(),
      category: newsCategory,
      audience: newsAudience,
      cover_image_url: newsCoverUrl.trim() || undefined,
      is_pinned: newsPinned,
      status: newsStatus,
      author_user_id: currentUser.id,
      author_name: actorName,
      author_role: currentUser.role,
    });
    refreshNews();
    setSelectedArticle(created);
    setShowNewsForm(false);
    setNewsTitle('');
    setNewsSummary('');
    setNewsContent('');
    setNewsCoverUrl('');
    setNewsPinned(false);
    onDataChanged?.();
  };

  const handleTogglePinNews = (article: SchoolNewsArticle) => {
    dbStore.updateSchoolNewsArticle(article.news_id, { is_pinned: !article.is_pinned });
    refreshNews();
    onDataChanged?.();
  };

  const handleTogglePublishNews = (article: SchoolNewsArticle) => {
    dbStore.updateSchoolNewsArticle(article.news_id, {
      status: article.status === 'published' ? 'draft' : 'published',
    });
    refreshNews();
    onDataChanged?.();
  };

  const handleDeleteNews = (newsId: string) => {
    dbStore.deleteSchoolNewsArticle(newsId);
    setConfirmDeleteNewsId(null);
    if (selectedArticle?.news_id === newsId) setSelectedArticle(null);
    refreshNews();
    onDataChanged?.();
  };

  // =========================================================================
  // 6. DISCUSSION GROUPS
  // =========================================================================
  const [groups, setGroups] = useState<DiscussionGroup[]>(() =>
    dbStore.getDiscussionGroups({ role: currentUser.role, classIds: userClassIds })
  );
  const [selectedGroupId, setSelectedGroupId] = useState<string>(() => groups[0]?.group_id || '');
  const [posts, setPosts] = useState<DiscussionPost[]>(() => dbStore.getDiscussionPosts());
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupAudience, setGroupAudience] = useState<DiscussionGroup['audience']>('everyone');
  const [groupClassId, setGroupClassId] = useState<number>(classes[0]?.class_id || 0);
  const [newPostContent, setNewPostContent] = useState('');
  const [replyingToPostId, setReplyingToPostId] = useState<string | null>(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(null);

  const refreshGroupsAndPosts = () => {
    const nextGroups = dbStore.getDiscussionGroups({ role: currentUser.role, classIds: userClassIds });
    setGroups(nextGroups);
    setPosts(dbStore.getDiscussionPosts());
    if (nextGroups.length > 0 && !nextGroups.some((g) => g.group_id === selectedGroupId)) {
      setSelectedGroupId(nextGroups[0].group_id);
    }
  };

  const activeGroup = groups.find((g) => g.group_id === selectedGroupId) || groups[0] || null;
  const activeGroupPosts = useMemo(() => {
    if (!activeGroup) return [];
    return posts.filter((p) => p.group_id === activeGroup.group_id);
  }, [posts, activeGroup]);

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    const cls = classes.find((c) => Number(c.class_id) === Number(groupClassId));
    const created = dbStore.createDiscussionGroup({
      name: groupName.trim(),
      description: groupDesc.trim() || 'School community discussion channel',
      audience: groupAudience,
      target_class_id: groupAudience === 'class' ? groupClassId : null,
      target_class_name: groupAudience === 'class' ? cls?.class_name : undefined,
      created_by_user_id: currentUser.id,
      created_by_name: actorName,
    });
    refreshGroupsAndPosts();
    setSelectedGroupId(created.group_id);
    setShowGroupForm(false);
    setGroupName('');
    setGroupDesc('');
    onDataChanged?.();
  };

  const handleAddPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !newPostContent.trim()) return;
    dbStore.addDiscussionPost({
      group_id: activeGroup.group_id,
      author_user_id: currentUser.id,
      author_name: actorName,
      author_role: currentUser.role,
      content: newPostContent.trim(),
      parent_post_id: replyingToPostId,
    });
    setNewPostContent('');
    setReplyingToPostId(null);
    refreshGroupsAndPosts();
    onDataChanged?.();
  };

  const handleDeleteGroup = (groupId: string) => {
    dbStore.deleteDiscussionGroup(groupId);
    setConfirmDeleteGroupId(null);
    refreshGroupsAndPosts();
    onDataChanged?.();
  };

  const handleDeletePost = (postId: string) => {
    dbStore.deleteDiscussionPost(postId);
    refreshGroupsAndPosts();
    onDataChanged?.();
  };

  // =========================================================================
  // 7. POLLS & SURVEYS
  // =========================================================================
  const [polls, setPolls] = useState<SchoolPoll[]>(() =>
    dbStore.getSchoolPolls({ role: currentUser.role, classIds: userClassIds })
  );
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollDesc, setPollDesc] = useState('');
  const [pollAudience, setPollAudience] = useState<SchoolPoll['audience']>('everyone');
  const [pollClassId, setPollClassId] = useState<number>(classes[0]?.class_id || 0);
  const [pollAllowMulti, setPollAllowMulti] = useState(false);
  const [pollClosesAt, setPollClosesAt] = useState('');
  const [pollOptionsInput, setPollOptionsInput] = useState<string[]>(['Yes, I agree', 'No, prefer alternative', 'Need more details']);
  const [draftVotes, setDraftVotes] = useState<Record<string, string[]>>({});
  const [confirmDeletePollId, setConfirmDeletePollId] = useState<string | null>(null);

  const refreshPolls = () => {
    setPolls(dbStore.getSchoolPolls({ role: currentUser.role, classIds: userClassIds }));
  };

  const handleCreatePoll = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pollOptionsInput.map((o) => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || cleaned.length < 2) return;
    dbStore.createSchoolPoll({
      question: pollQuestion.trim(),
      description: pollDesc.trim() || undefined,
      audience: pollAudience,
      target_class_id: pollAudience === 'class' ? pollClassId : null,
      allow_multiple: pollAllowMulti,
      option_labels: cleaned,
      closes_at: pollClosesAt || undefined,
      created_by_user_id: currentUser.id,
      created_by_name: actorName,
    });
    setShowPollForm(false);
    setPollQuestion('');
    setPollDesc('');
    setPollOptionsInput(['Option 1', 'Option 2']);
    refreshPolls();
    onDataChanged?.();
  };

  const handleVoteToggle = (poll: SchoolPoll, optionId: string) => {
    if (poll.status !== 'open') return;
    const existingVote = poll.votes.find((v) => Number(v.user_id) === Number(currentUser.id));
    const currentSel = draftVotes[poll.poll_id] ?? existingVote?.option_ids ?? [];
    const nextSel = poll.allow_multiple
      ? currentSel.includes(optionId)
        ? currentSel.filter((id) => id !== optionId)
        : [...currentSel, optionId]
      : [optionId];
    setDraftVotes((prev) => ({ ...prev, [poll.poll_id]: nextSel }));
  };

  const handleCastVote = (poll: SchoolPoll) => {
    const existingVote = poll.votes.find((v) => Number(v.user_id) === Number(currentUser.id));
    const chosen = draftVotes[poll.poll_id] ?? existingVote?.option_ids ?? [];
    if (chosen.length === 0) return;
    dbStore.submitPollVote({
      pollId: poll.poll_id,
      userId: currentUser.id,
      voterName: actorName,
      voterRole: currentUser.role,
      optionIds: chosen,
    });
    refreshPolls();
    onDataChanged?.();
  };

  // =========================================================================
  // RENDER: NEWS MANAGEMENT
  // =========================================================================
  if (mode === 'news_management') {
    const filteredNews = newsList.filter((a) => {
      if (newsCategoryFilter !== 'all' && a.category !== newsCategoryFilter) return false;
      const q = newsSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q)
      );
    });
    const currentReader = selectedArticle
      ? newsList.find((n) => n.news_id === selectedArticle.news_id) || filteredNews[0] || null
      : filteredNews[0] || null;

    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Newspaper className="w-5 h-5 text-slate-800" />
            <div>
              <h3 className="text-base font-bold text-slate-900">School News Management</h3>
              <p className="text-xs text-slate-500">
                Publish official school stories, academic highlights, sports updates, and circulars
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={newsCategoryFilter}
              onChange={(e) => setNewsCategoryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
            >
              <option value="all">All Categories</option>
              <option value="Academic">Academic</option>
              <option value="Sports">Sports</option>
              <option value="Events">Events</option>
              <option value="Administration">Administration</option>
              <option value="Community">Community</option>
            </select>
            {isStaff && (
              <button
                type="button"
                onClick={() => setShowNewsForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                {showNewsForm ? 'Close Editor' : 'Publish News'}
              </button>
            )}
          </div>
        </div>

        {showNewsForm && isStaff && (
          <form onSubmit={handlePublishNews} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Create School News Article
            </h4>
            {newsError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{newsError}</div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Headline</label>
                <input
                  type="text"
                  value={newsTitle}
                  onChange={(e) => setNewsTitle(e.target.value)}
                  placeholder="e.g. Science Fair Winners & Inter-School Qualifiers"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={newsCategory}
                  onChange={(e) => setNewsCategory(e.target.value as SchoolNewsCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Academic">Academic</option>
                  <option value="Sports">Sports</option>
                  <option value="Events">Events</option>
                  <option value="Administration">Administration</option>
                  <option value="Community">Community</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Audience</label>
                <select
                  value={newsAudience}
                  onChange={(e) => setNewsAudience(e.target.value as SchoolNewsArticle['audience'])}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="everyone">Everyone</option>
                  <option value="parents">Parents</option>
                  <option value="students">Students</option>
                  <option value="staff">Staff Only</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Publish Status</label>
                <select
                  value={newsStatus}
                  onChange={(e) => setNewsStatus(e.target.value as 'published' | 'draft')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="published">Published Immediately</option>
                  <option value="draft">Save as Draft</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cover Image URL (optional)</label>
                <input
                  type="url"
                  value={newsCoverUrl}
                  onChange={(e) => setNewsCoverUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Summary Lead</label>
              <input
                type="text"
                value={newsSummary}
                onChange={(e) => setNewsSummary(e.target.value)}
                placeholder="Brief one-line overview..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Article Story</label>
              <textarea
                rows={5}
                value={newsContent}
                onChange={(e) => setNewsContent(e.target.value)}
                placeholder="Write the full school news article..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsPinned}
                  onChange={(e) => setNewsPinned(e.target.checked)}
                />
                Pin story to top of news feed
              </label>
              <button
                type="submit"
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                Save Article
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-3 flex flex-col max-h-[540px]">
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={newsSearch}
                onChange={(e) => setNewsSearch(e.target.value)}
                placeholder="Search school news..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
              {filteredNews.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  No news articles published for this filter.
                </div>
              ) : (
                filteredNews.map((art) => {
                  const active = currentReader?.news_id === art.news_id;
                  return (
                    <button
                      key={art.news_id}
                      type="button"
                      onClick={() => setSelectedArticle(art)}
                      className={`w-full text-left p-3 rounded-lg transition-colors ${
                        active ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 line-clamp-2">{art.title}</span>
                        {art.is_pinned && <Pin className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-1" />}
                      </div>
                      <div className="text-xs text-slate-600 line-clamp-2 mt-1">{art.summary}</div>
                      <div className="mt-1.5 text-[11px] font-mono text-slate-500">
                        {art.category} · {art.audience} · {art.status === 'draft' ? 'DRAFT · ' : ''}
                        {new Date(art.published_at).toLocaleDateString()}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 min-h-[420px]">
            {!currentReader ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-sm">
                <Newspaper className="w-8 h-8 text-slate-300 mb-2" />
                Select a news article to read.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="text-xs font-mono text-slate-500 uppercase tracking-wider">
                      {currentReader.category} · Audience: {currentReader.audience} · {currentReader.status}
                    </div>
                    <h4 className="text-xl font-bold text-slate-900 mt-1">{currentReader.title}</h4>
                    <div className="text-xs text-slate-500 mt-1">
                      By {currentReader.author_name} ·{' '}
                      <span className="font-mono">{new Date(currentReader.published_at).toLocaleString()}</span>
                    </div>
                  </div>
                  {(isLeadership || Number(currentReader.author_user_id) === Number(currentUser.id)) && isStaff && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePinNews(currentReader)}
                        className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        {currentReader.is_pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                        {currentReader.is_pinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePublishNews(currentReader)}
                        className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        {currentReader.status === 'published' ? 'Move to Draft' : 'Publish'}
                      </button>
                      {confirmDeleteNewsId === currentReader.news_id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteNews(currentReader.news_id)}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-lg whitespace-nowrap shrink-0"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteNewsId(null)}
                            className="px-2 py-1.5 text-xs border border-slate-200 rounded-lg whitespace-nowrap shrink-0"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteNewsId(currentReader.news_id)}
                          className="p-1.5 text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
                          title="Delete article"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {currentReader.cover_image_url && isSafeImageUrl(currentReader.cover_image_url) && (
                  <img
                    src={currentReader.cover_image_url}
                    alt={currentReader.title}
                    className="w-full max-h-60 object-cover rounded-xl border border-slate-200"
                  />
                )}

                <p className="text-sm font-medium text-slate-700 leading-relaxed">{currentReader.summary}</p>
                <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {currentReader.content}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: DISCUSSION GROUPS
  // =========================================================================
  if (mode === 'discussion_groups') {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-slate-800" />
            <div>
              <h3 className="text-base font-bold text-slate-900">School Discussion Groups</h3>
              <p className="text-xs text-slate-500">
                Topic-based channels for staff collaboration, parent forums, and class discussions
              </p>
            </div>
          </div>
          {isStaff && (
            <button
              type="button"
              onClick={() => setShowGroupForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {showGroupForm ? 'Cancel' : 'Create Discussion Group'}
            </button>
          )}
        </div>

        {showGroupForm && isStaff && (
          <form onSubmit={handleCreateGroup} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">New Discussion Group</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Group Name</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Grade 7 Exam Prep Forum"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Audience</label>
                <select
                  value={groupAudience}
                  onChange={(e) => setGroupAudience(e.target.value as DiscussionGroup['audience'])}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="everyone">Everyone</option>
                  <option value="staff">Staff Only</option>
                  <option value="teachers">Teachers Only</option>
                  <option value="parents">Parents Only</option>
                  <option value="students">Students Only</option>
                  <option value="class">Specific Class</option>
                </select>
              </div>
              {groupAudience === 'class' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Target Class</label>
                  <select
                    value={groupClassId}
                    onChange={(e) => setGroupClassId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description / Purpose</label>
              <input
                type="text"
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                placeholder="What should participants discuss in this channel?"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
              >
                Create Group
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-3 space-y-1 max-h-[540px] overflow-y-auto">
            {groups.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No discussion groups visible for your account yet.
              </div>
            ) : (
              groups.map((grp) => {
                const count = posts.filter((p) => p.group_id === grp.group_id).length;
                const active = activeGroup?.group_id === grp.group_id;
                return (
                  <button
                    key={grp.group_id}
                    type="button"
                    onClick={() => {
                      setSelectedGroupId(grp.group_id);
                      setReplyingToPostId(null);
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white hover:bg-slate-50 border-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold truncate">{grp.name}</span>
                      <span className={`text-xs font-mono tabular-nums ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                        {count}
                      </span>
                    </div>
                    <div className={`text-xs mt-1 line-clamp-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                      {grp.description}
                    </div>
                    <div className={`text-[11px] font-mono mt-1 ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                      {grp.audience === 'class' ? grp.target_class_name || 'Class' : grp.audience} · by {grp.created_by_name}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col min-h-[460px] max-h-[540px]">
            {!activeGroup ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-sm">
                <MessageSquare className="w-8 h-8 text-slate-300 mb-2" />
                Select or create a discussion group to start collaborating.
              </div>
            ) : (
              <>
                <div className="border-b border-slate-200 pb-3 mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-base font-bold text-slate-900">{activeGroup.name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {activeGroup.description} · Audience: {activeGroup.audience === 'class' ? activeGroup.target_class_name : activeGroup.audience}
                    </p>
                  </div>
                  {(isLeadership || Number(activeGroup.created_by_user_id) === Number(currentUser.id)) && isStaff && (
                    <div className="flex items-center gap-1.5">
                      {confirmDeleteGroupId === activeGroup.group_id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteGroup(activeGroup.group_id)}
                            className="px-2.5 py-1 text-xs font-semibold bg-red-600 text-white rounded-lg"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGroupId(null)}
                            className="px-2 py-1 text-xs border border-slate-200 rounded-lg"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGroupId(activeGroup.group_id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 border border-red-200 rounded-lg"
                          title="Delete group"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  {activeGroupPosts.length === 0 ? (
                    <div className="py-14 text-center text-sm text-slate-500">
                      No discussion posts yet. Share the first message below.
                    </div>
                  ) : (
                    activeGroupPosts.map((post) => {
                      const parentPost = post.parent_post_id
                        ? activeGroupPosts.find((p) => p.post_id === post.parent_post_id)
                        : null;
                      const canDelete = isLeadership || Number(post.author_user_id) === Number(currentUser.id);
                      return (
                        <div key={post.post_id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-bold text-slate-900">
                              {post.author_name}{' '}
                              <span className="font-normal text-slate-500">· {post.author_role.replace(/_/g, ' ')}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono text-slate-500">
                                {new Date(post.created_at).toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() => setReplyingToPostId(post.post_id)}
                                className="text-xs font-medium text-slate-600 hover:text-slate-900"
                              >
                                Reply
                              </button>
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeletePost(post.post_id)}
                                  className="text-xs text-red-600 hover:text-red-800"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                          {parentPost && (
                            <div className="mt-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded text-xs text-slate-500 line-clamp-1">
                              Replying to {parentPost.author_name}: “{parentPost.content}”
                            </div>
                          )}
                          <div className="mt-1.5 text-sm text-slate-800 whitespace-pre-wrap">{post.content}</div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form onSubmit={handleAddPost} className="mt-4 pt-3 border-t border-slate-200 space-y-2">
                  {replyingToPostId && (
                    <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-100 px-3 py-1 rounded-lg">
                      <span>Replying to selected post</span>
                      <button type="button" onClick={() => setReplyingToPostId(null)} className="font-semibold text-slate-900">
                        Clear
                      </button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPostContent}
                      onChange={(e) => setNewPostContent(e.target.value)}
                      placeholder={`Post in ${activeGroup.name}...`}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      Post
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: POLLS & SURVEYS
  // =========================================================================
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-5 h-5 text-slate-800" />
          <div>
            <h3 className="text-base font-bold text-slate-900">Surveys & Polls</h3>
            <p className="text-xs text-slate-500">
              Gather quick school-wide or class feedback with real-time participation results
            </p>
          </div>
        </div>
        {isStaff && (
          <button
            type="button"
            onClick={() => setShowPollForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showPollForm ? 'Cancel' : 'Create Poll'}
          </button>
        )}
      </div>

      {showPollForm && isStaff && (
        <form onSubmit={handleCreatePoll} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h4 className="text-sm font-bold text-slate-900">Launch New Survey / Poll</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Question</label>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="e.g. Preferred Weekend for Sports Day?"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Context (optional)</label>
              <input
                type="text"
                value={pollDesc}
                onChange={(e) => setPollDesc(e.target.value)}
                placeholder="Brief details for voters"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Audience</label>
              <select
                value={pollAudience}
                onChange={(e) => setPollAudience(e.target.value as SchoolPoll['audience'])}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="everyone">Everyone</option>
                <option value="staff">Staff Only</option>
                <option value="teachers">Teachers Only</option>
                <option value="parents">Parents Only</option>
                <option value="students">Students Only</option>
                <option value="class">Specific Class</option>
              </select>
            </div>
            {pollAudience === 'class' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                <select
                  value={pollClassId}
                  onChange={(e) => setPollClassId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Closes Date (optional)</label>
                <input
                  type="date"
                  value={pollClosesAt}
                  onChange={(e) => setPollClosesAt(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pollAllowMulti}
                  onChange={(e) => setPollAllowMulti(e.target.checked)}
                />
                Allow multiple choices
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Answer Options</label>
              {pollOptionsInput.length < 8 && (
                <button
                  type="button"
                  onClick={() => setPollOptionsInput((prev) => [...prev, `Option ${prev.length + 1}`])}
                  className="text-xs font-semibold text-slate-800 hover:underline"
                >
                  + Add Option
                </button>
              )}
            </div>
            {pollOptionsInput.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) =>
                    setPollOptionsInput((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                  }
                  className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
                {pollOptionsInput.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setPollOptionsInput((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-xs text-red-600 px-2 py-1"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
            >
              Launch Poll
            </button>
          </div>
        </form>
      )}

      {polls.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
          No surveys or polls are currently active.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {polls.map((poll) => {
            const totalVoters = poll.votes.length;
            const myVote = poll.votes.find((v) => Number(v.user_id) === Number(currentUser.id));
            const currentSelection = draftVotes[poll.poll_id] ?? myVote?.option_ids ?? [];
            const canManage = isLeadership || Number(poll.created_by_user_id) === Number(currentUser.id);

            return (
              <div key={poll.poll_id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        Audience: {poll.audience} ·{' '}
                        <span className={poll.status === 'open' ? 'text-emerald-700 font-bold' : 'text-slate-600 font-bold'}>
                          {poll.status.toUpperCase()}
                        </span>{' '}
                        · {totalVoters} vote(s)
                      </div>
                      <h4 className="text-base font-bold text-slate-900 mt-1">{poll.question}</h4>
                      {poll.description && <p className="text-xs text-slate-600 mt-1">{poll.description}</p>}
                    </div>
                    {canManage && isStaff && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            dbStore.togglePollStatus(poll.poll_id);
                            refreshPolls();
                            onDataChanged?.();
                          }}
                          className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
                          title={poll.status === 'open' ? 'Close Poll' : 'Reopen Poll'}
                        >
                          {poll.status === 'open' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                        </button>
                        {confirmDeletePollId === poll.poll_id ? (
                          <button
                            type="button"
                            onClick={() => {
                              dbStore.deleteSchoolPoll(poll.poll_id);
                              setConfirmDeletePollId(null);
                              refreshPolls();
                              onDataChanged?.();
                            }}
                            className="px-2 py-1 text-xs font-semibold bg-red-600 text-white rounded-lg"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePollId(poll.poll_id)}
                            className="p-1.5 border border-red-200 text-red-600 rounded-lg hover:bg-red-50"
                            title="Delete Poll"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {poll.options.map((opt) => {
                      const optVotes = poll.votes.filter((v) => v.option_ids.includes(opt.option_id)).length;
                      const pct = totalVoters > 0 ? Math.round((optVotes / totalVoters) * 100) : 0;
                      const selected = currentSelection.includes(opt.option_id);
                      return (
                        <button
                          key={opt.option_id}
                          type="button"
                          disabled={poll.status !== 'open'}
                          onClick={() => handleVoteToggle(poll, opt.option_id)}
                          className={`w-full text-left p-3 rounded-lg border transition-colors ${
                            selected
                              ? 'border-slate-900 bg-slate-50'
                              : 'border-slate-200 hover:bg-slate-50'
                          } disabled:opacity-75`}
                        >
                          <div className="flex items-center justify-between gap-2 text-sm font-medium text-slate-900">
                            <span className="flex items-center gap-2">
                              <input
                                type={poll.allow_multiple ? 'checkbox' : 'radio'}
                                readOnly
                                checked={selected}
                                className="accent-slate-900"
                              />
                              <span>{opt.label}</span>
                            </span>
                            <span className="text-xs font-mono tabular-nums text-slate-600">
                              {optVotes} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-slate-900 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Created by {poll.created_by_name}
                    {myVote && (
                      <span className="ml-2 text-emerald-700 font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Voted
                      </span>
                    )}
                  </span>
                  {poll.status === 'open' && (
                    <button
                      type="button"
                      disabled={currentSelection.length === 0}
                      onClick={() => handleCastVote(poll)}
                      className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                    >
                      {myVote ? 'Update Vote' : 'Submit Vote'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
