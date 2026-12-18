export type DevPage = {
  description: string;
  path: string;
  title: string;
};

export const devPages: DevPage[] = [
  {
    description: "Prototypes of ideas for turning visitors' phones on a table into one screen",
    path: "/dev/proto",
    title: "Multi-tile streaming prototypes",
  },
  {
    description: "Song list and form for checking API calls",
    path: "/dev/songs",
    title: "Songs",
  },
];
