import { ProtoMockPage } from "#/pages/proto-mock/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

export const meta = () => [{ title: `Phone mock | ${APP_NAME}` }];

const ProtoMock = () => <ProtoMockPage />;

export default ProtoMock;
