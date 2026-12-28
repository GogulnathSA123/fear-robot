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
