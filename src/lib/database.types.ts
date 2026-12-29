import type { DisciplineId } from './constants';

export type MemberRole = 'admin' | 'member';
export type MemberStatus = 'active' | 'pending' | 'disabled';

export type Profile = {
  id: string;
  email: string;
  display_name: string;
  avatar_path: string | null;
  discipline: DisciplineId;
  skills: string[];
  bio: string;
  timezone: string;
  role: MemberRole;
  status: MemberStatus;
  created_at: string;
  updated_at: string;
};

export type TeamInvite = {
  email: string;
  role: MemberRole;
  discipline: DisciplineId;
  invited_by: string | null;
  created_at: string;
};

export type ChannelKind = 'general' | 'discipline' | 'project' | 'dm';

export type Channel = {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: ChannelKind;
  discipline: DisciplineId | null;
  dm_pair: string | null;
  created_by: string | null;
  created_at: string;
};

export type ChannelMember = {
  channel_id: string;
  user_id: string;
  joined_at: string;
};

export type MessageAttachment = {
  name: string;
  path: string;
  mime: string;
  size: number;
};

export type Message = {
  id: string;
  channel_id: string;
  author_id: string;
  parent_id: string | null;
  body: string;
  attachments: MessageAttachment[];
  mentions: string[];
  edited_at: string | null;
  created_at: string;
};

export type SimulationStatus = 'running' | 'completed' | 'failed' | 'archived';

export type SimulationFileKind = 'plot' | 'csv' | 'video' | 'other';

export type SimulationFile = {
  name: string;
  path: string;
  mime: string;
  size: number;
  kind: SimulationFileKind;
};

export type DriveLink = {
  id: string;
  name: string;
  url: string;
  mimeType?: string;
};

export type SimulationRun = {
  id: string;
  title: string;
  description: string;
  discipline: DisciplineId;
  solver: string;
  status: SimulationStatus;
  git_commit: string;
  parameters: Record<string, string | number>;
  metrics: Record<string, string | number>;
  files: SimulationFile[];
  drive_links: DriveLink[];
  tags: string[];
  author_id: string;
  created_at: string;
  updated_at: string;
};

export type VaultNote = {
  id: string;
  slug: string;
  title: string;
  folder: string;
  content: string;
  tags: string[];
  discipline: DisciplineId | null;
  linked_simulation_id: string | null;
  author_id: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type DebugSeverity = 'low' | 'medium' | 'high' | 'critical';
export type DebugStatus = 'open' | 'investigating' | 'solved';

export type DebugIssue = {
  id: string;
  title: string;
  error_log: string;
  environment: string;
  steps_tried: string;
  discipline: DisciplineId;
  severity: DebugSeverity;
  status: DebugStatus;
  assignee_id: string | null;
  github_issue_url: string;
  tags: string[];
  author_id: string;
  created_at: string;
  updated_at: string;
};

export type DebugReply = {
  id: string;
  issue_id: string;
  author_id: string;
  body: string;
  is_accepted_fix: boolean;
  created_at: string;
};

export type ResearchPaper = {
  id: string;
  title: string;
  authors: string[];
  abstract: string;
  url: string;
  pdf_url: string;
  source: 'arxiv' | 'semantic_scholar' | 'manual';
  external_id: string;
  published_year: number | null;
  discipline: DisciplineId;
  tags: string[];
  notes: string;
  saved_by: string;
  created_at: string;
};

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export type MissionTask = {
  id: string;
  title: string;
  description: string;
  discipline: DisciplineId;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  due_date: string | null;
  milestone: string;
  author_id: string;
  created_at: string;
  updated_at: string;
};

export type MeetingLink = {
  id: string;
  title: string;
  url: string;
  schedule: string;
  discipline: DisciplineId | null;
  created_by: string;
  created_at: string;
};

export type IdeaCategory = 'idea' | 'research_idea';
export type IdeaStatus = 'brainstorm' | 'exploring' | 'prototype' | 'approved' | 'archived';
export type BomItemStatus = 'need' | 'ordered' | 'have';

export type IdeaBomItem = {
  id: string;
  name: string;
  spec: string;
  qty: number;
  unit_cost: number;
  url: string;
  status: BomItemStatus;
};

export type IdeaStep = {
  id: string;
  title: string;
  done: boolean;
  owner_id: string | null;
};

export type Idea = {
  id: string;
  title: string;
  summary: string;
  problem_statement: string;
  hypothesis: string;
  success_metrics: string;
  sketch_data: string;
  bom: IdeaBomItem[];
  steps: IdeaStep[];
  category: IdeaCategory;
  discipline: DisciplineId;
  status: IdeaStatus;
  reference_urls: string[];
  tags: string[];
  author_id: string;
  created_at: string;
  updated_at: string;
};

export type IdeaComment = {
  id: string;
  idea_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

export type IdeaVote = {
  idea_id: string;
  user_id: string;
  created_at: string;
};

export type HelpRequestType = 'paper' | 'resource' | 'review' | 'hardware' | 'other';
export type HelpRequestUrgency = 'normal' | 'urgent';
export type HelpRequestStatus = 'pending' | 'claimed' | 'resolved';

export type HelpRequest = {
  id: string;
  title: string;
  details: string;
  help_type: HelpRequestType;
  resource_url: string;
  discipline: DisciplineId;
  urgency: HelpRequestUrgency;
  status: HelpRequestStatus;
  requester_id: string;
  helper_id: string | null;
  resolution_note: string;
  created_at: string;
  updated_at: string;
};

export type RoadmapStageStatus = 'upcoming' | 'in_progress' | 'completed';

export type RoadmapDeliverable = {
  id: string;
  title: string;
  done: boolean;
};

export type RoadmapStage = {
  id: string;
  stage_order: number;
  phase: string;
  title: string;
  short_label: string;
  description: string;
  status: RoadmapStageStatus;
  disciplines: DisciplineId[];
  deliverables: RoadmapDeliverable[];
  notes: string;
  target_date: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          email: string;
          display_name: string;
          avatar_path?: string | null;
          discipline?: DisciplineId;
          skills?: string[];
          bio?: string;
          timezone?: string;
          role?: MemberRole;
          status?: MemberStatus;
        };
        Update: {
          display_name?: string;
          avatar_path?: string | null;
          discipline?: DisciplineId;
          skills?: string[];
          bio?: string;
          timezone?: string;
          role?: MemberRole;
          status?: MemberStatus;
        };
        Relationships: [];
      };
      team_invites: {
        Row: TeamInvite;
        Insert: {
          email: string;
          role?: MemberRole;
          discipline?: DisciplineId;
          invited_by?: string | null;
        };
        Update: {
          role?: MemberRole;
          discipline?: DisciplineId;
        };
        Relationships: [];
      };
      channels: {
        Row: Channel;
        Insert: {
          slug: string;
          name: string;
          description?: string;
          kind?: ChannelKind;
          discipline?: DisciplineId | null;
          dm_pair?: string | null;
          created_by?: string | null;
        };
        Update: {
          name?: string;
          description?: string;
        };
        Relationships: [];
      };
      channel_members: {
        Row: ChannelMember;
        Insert: {
          channel_id: string;
          user_id: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      messages: {
        Row: Message;
        Insert: {
          channel_id: string;
          author_id: string;
          parent_id?: string | null;
          body: string;
          attachments?: MessageAttachment[];
          mentions?: string[];
        };
        Update: {
          body?: string;
          attachments?: MessageAttachment[];
          mentions?: string[];
          edited_at?: string | null;
        };
        Relationships: [];
      };
      simulations: {
        Row: SimulationRun;
        Insert: {
          title: string;
          description?: string;
          discipline?: DisciplineId;
          solver?: string;
          status?: SimulationStatus;
          git_commit?: string;
          parameters?: Record<string, string | number>;
          metrics?: Record<string, string | number>;
          files?: SimulationFile[];
          drive_links?: DriveLink[];
          tags?: string[];
          author_id: string;
        };
        Update: {
          title?: string;
          description?: string;
          discipline?: DisciplineId;
          solver?: string;
          status?: SimulationStatus;
          git_commit?: string;
          parameters?: Record<string, string | number>;
          metrics?: Record<string, string | number>;
          files?: SimulationFile[];
          drive_links?: DriveLink[];
          tags?: string[];
        };
        Relationships: [];
      };
      vault_notes: {
        Row: VaultNote;
        Insert: {
          slug: string;
          title: string;
          folder?: string;
          content?: string;
          tags?: string[];
          discipline?: DisciplineId | null;
          linked_simulation_id?: string | null;
          author_id: string;
          updated_by?: string | null;
        };
        Update: {
          slug?: string;
          title?: string;
          folder?: string;
          content?: string;
          tags?: string[];
          discipline?: DisciplineId | null;
          linked_simulation_id?: string | null;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      debug_issues: {
        Row: DebugIssue;
        Insert: {
          title: string;
          error_log?: string;
          environment?: string;
          steps_tried?: string;
          discipline?: DisciplineId;
          severity?: DebugSeverity;
          status?: DebugStatus;
          assignee_id?: string | null;
          github_issue_url?: string;
          tags?: string[];
          author_id: string;
        };
        Update: {
          title?: string;
          error_log?: string;
          environment?: string;
          steps_tried?: string;
          discipline?: DisciplineId;
          severity?: DebugSeverity;
          status?: DebugStatus;
          assignee_id?: string | null;
          github_issue_url?: string;
          tags?: string[];
        };
        Relationships: [];
      };
      debug_replies: {
        Row: DebugReply;
        Insert: {
          issue_id: string;
          author_id: string;
          body: string;
          is_accepted_fix?: boolean;
        };
        Update: {
          body?: string;
          is_accepted_fix?: boolean;
        };
        Relationships: [];
      };
      research_papers: {
        Row: ResearchPaper;
        Insert: {
          title: string;
          authors?: string[];
          abstract?: string;
          url?: string;
          pdf_url?: string;
          source?: 'arxiv' | 'semantic_scholar' | 'manual';
          external_id?: string;
          published_year?: number | null;
          discipline?: DisciplineId;
          tags?: string[];
          notes?: string;
          saved_by: string;
        };
        Update: {
          discipline?: DisciplineId;
          tags?: string[];
          notes?: string;
        };
        Relationships: [];
      };
      mission_tasks: {
        Row: MissionTask;
        Insert: {
          title: string;
          description?: string;
          discipline?: DisciplineId;
          status?: TaskStatus;
          priority?: TaskPriority;
          assignee_id?: string | null;
          due_date?: string | null;
          milestone?: string;
          author_id: string;
        };
        Update: {
          title?: string;
          description?: string;
          discipline?: DisciplineId;
          status?: TaskStatus;
          priority?: TaskPriority;
          assignee_id?: string | null;
          due_date?: string | null;
          milestone?: string;
        };
        Relationships: [];
      };
      meeting_links: {
        Row: MeetingLink;
        Insert: {
          title: string;
          url: string;
          schedule?: string;
          discipline?: DisciplineId | null;
          created_by: string;
        };
        Update: {
          title?: string;
          url?: string;
          schedule?: string;
        };
        Relationships: [];
      };
      ideas: {
        Row: Idea;
        Insert: {
          title: string;
          summary?: string;
          problem_statement?: string;
          hypothesis?: string;
          success_metrics?: string;
          sketch_data?: string;
          bom?: IdeaBomItem[];
          steps?: IdeaStep[];
          category?: IdeaCategory;
          discipline?: DisciplineId;
          status?: IdeaStatus;
          reference_urls?: string[];
          tags?: string[];
          author_id: string;
        };
        Update: {
          title?: string;
          summary?: string;
          problem_statement?: string;
          hypothesis?: string;
          success_metrics?: string;
          sketch_data?: string;
          bom?: IdeaBomItem[];
          steps?: IdeaStep[];
          category?: IdeaCategory;
          discipline?: DisciplineId;
          status?: IdeaStatus;
          reference_urls?: string[];
          tags?: string[];
        };
        Relationships: [];
      };
      idea_comments: {
        Row: IdeaComment;
        Insert: {
          idea_id: string;
          author_id: string;
          body: string;
        };
        Update: {
          body?: string;
        };
        Relationships: [];
      };
      idea_votes: {
        Row: IdeaVote;
        Insert: {
          idea_id: string;
          user_id: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      help_requests: {
        Row: HelpRequest;
        Insert: {
          title: string;
          details?: string;
          help_type?: HelpRequestType;
          resource_url?: string;
          discipline?: DisciplineId;
          urgency?: HelpRequestUrgency;
          status?: HelpRequestStatus;
          requester_id: string;
          helper_id?: string | null;
          resolution_note?: string;
        };
        Update: {
          title?: string;
          details?: string;
          help_type?: HelpRequestType;
          resource_url?: string;
          discipline?: DisciplineId;
          urgency?: HelpRequestUrgency;
          status?: HelpRequestStatus;
          helper_id?: string | null;
          resolution_note?: string;
        };
        Relationships: [];
      };
      roadmap_stages: {
        Row: RoadmapStage;
        Insert: {
          stage_order: number;
          phase?: string;
          title: string;
          short_label: string;
          description?: string;
          status?: RoadmapStageStatus;
          disciplines?: DisciplineId[];
          deliverables?: RoadmapDeliverable[];
          notes?: string;
          target_date?: string | null;
          updated_by?: string | null;
        };
        Update: {
          stage_order?: number;
          phase?: string;
          title?: string;
          short_label?: string;
          description?: string;
          status?: RoadmapStageStatus;
          disciplines?: DisciplineId[];
          deliverables?: RoadmapDeliverable[];
          notes?: string;
          target_date?: string | null;
          updated_by?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_active_member: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      can_access_channel: {
        Args: { target_channel_id: string };
        Returns: boolean;
      };
      get_or_create_dm: {
        Args: { other_user_id: string };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
