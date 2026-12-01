export const OWNER = '000000000000000000000001';
export const STUDENT = '000000000000000000000002';
export const WEB = '100000000000000000000001';
export const OTHER = '100000000000000000000002';
export const P1 = '200000000000000000000001';
export const P2 = '200000000000000000000002';
export const P3 = '200000000000000000000003';
export const C1 = '300000000000000000000001';
export const C2 = '300000000000000000000002';
export const C3 = '300000000000000000000003';
export const demoUsers = [{ id: OWNER, username: 'community_owner' }, { id: STUDENT, username: 'campus_student' }];
const d = (n) => new Date(Date.UTC(2026, 10, n));
export function fixtures() {
    return {
        communities: [{ _id: WEB, name: 'WebDevelopment', slug: 'webdevelopment', description: 'Ask questions, share coding resources and discuss web development labs.', creatorId: OWNER, createdAt: d(1) }, { _id: OTHER, name: 'CampusLife', slug: 'campuslife', description: 'Everything about life on campus.', creatorId: STUDENT, createdAt: d(2) }],
        memberships: [{ userId: OWNER, communityId: WEB }, { userId: STUDENT, communityId: OTHER }],
        posts: [{ _id: P1, communityId: WEB, authorId: STUDENT, title: 'How do REST APIs work?', content: 'I am working on our Express lab. Can someone explain the difference between GET and POST?', score: 12, createdAt: d(3), removedAt: null }, { _id: P2, communityId: WEB, authorId: STUDENT, title: 'Spam: unrelated advertisements', content: 'Example inappropriate content for the moderation demonstration.', score: 0, createdAt: d(4), removedAt: null }, { _id: P3, communityId: OTHER, authorId: OWNER, title: 'Study group this week', content: 'Anyone interested in a study group?', score: 5, createdAt: d(5), removedAt: null }],
        comments: [{ _id: C1, postId: P1, authorId: STUDENT, parentCommentId: null, content: 'GET reads data and POST creates data.', createdAt: d(4), removedAt: null }, { _id: C2, postId: P1, authorId: OWNER, parentCommentId: C1, content: 'Exactly! Thanks for explaining.', createdAt: d(5), removedAt: null }, { _id: C3, postId: P1, authorId: STUDENT, parentCommentId: null, content: 'Example spam comment.', createdAt: d(6), removedAt: null }]
    };
}
