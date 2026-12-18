import { PlusIcon, QrCodeIcon } from "@phosphor-icons/react";

import { Button, Logo, Screen } from "#/shared/ui/index.ts";

export const HomePage = () => (
  <Screen
    brand={false}
    actions={
      <>
        <Button to="/puzzles/join" icon={<QrCodeIcon weight="bold" aria-hidden="true" />}>
          Join a room
        </Button>
        <Button
          to="/puzzles/new"
          variant="primary"
          icon={<PlusIcon weight="bold" aria-hidden="true" />}
        >
          Create a room
        </Button>
      </>
    }
  >
    <h1>
      <Logo size="large" />
    </h1>
  </Screen>
);
