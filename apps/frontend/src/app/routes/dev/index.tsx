import { DevIndexPage } from "#/pages/dev-index/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

export const meta = () => [{ title: `Dev pages | ${APP_NAME}` }];

const DevIndex = () => <DevIndexPage />;

export default DevIndex;
