import { CAREER } from '@config/Menu/Career';

// 모듈 정의 ( 사용권한에 따라 오픈 )
const packageInfo = [
  {
    packageCode: 'CAREER',
    packageName: 'Career',
    moduleList: CAREER,
  },
  {
    packageCode: 'BLOG',
    packageName: 'Blog',
    moduleList: [{
      moduleCode: 'BLOG_MAIN',
      moduleName: 'Blog',
      modulePath: '/forjun/blog',
      menuList: [
        { menuCode: 'BLOG_HOME', menuName: '블로그', menuPath: '/forjun/blog' },
      ],
    }],
  },
];

export default packageInfo;
