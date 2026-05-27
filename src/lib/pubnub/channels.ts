export interface ReleaseRoomChannels {
  doc: string;
  presence: string;
  comments: string;
  activity: string;
  notifications: string;
}

export function releaseRoomChannels(releaseId: string): ReleaseRoomChannels {
  const safeId = releaseId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return {
    doc: `release.${safeId}.doc`,
    presence: `release.${safeId}.presence`,
    comments: `release.${safeId}.comments`,
    activity: `release.${safeId}.activity`,
    notifications: `user.demo.notifications`
  };
}
