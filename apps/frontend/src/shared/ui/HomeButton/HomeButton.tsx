import { HouseIcon } from "@phosphor-icons/react";

import { Button } from "#/shared/ui/Button/index.ts";

type HomeButtonProps = {
  className?: string;
};

export const HomeButton = ({ className }: HomeButtonProps) => (
  <Button
    to="/"
    variant="primary"
    direction="back"
    className={className}
    icon={<HouseIcon weight="bold" aria-hidden="true" />}
  >
    Back to top
  </Button>
);
