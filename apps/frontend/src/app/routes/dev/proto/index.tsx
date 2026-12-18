import { ProtoIndexPage } from "#/pages/proto-index/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

export const meta = () => [{ title: `Prototypes | ${APP_NAME}` }];

const ProtoIndex = () => <ProtoIndexPage />;

export default ProtoIndex;
