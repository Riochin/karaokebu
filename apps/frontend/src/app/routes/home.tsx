import { HomePage } from "#/pages/home/index.ts";
import { APP_NAME } from "#/shared/config/index.ts";

export const meta = () => [{ title: APP_NAME }];

const Home = () => <HomePage />;

export default Home;
