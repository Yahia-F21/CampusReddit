const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('./db');
const User = require('../models/User');
const Community = require('../models/Community');
const Membership = require('../models/Membership');
const Post = require('../models/Post');
const Comment = require('../models/Comment');

const SAMPLE_USERS = [
  {
    username: 'ahmed_student',
    email: 'ahmed.student@example.com',
    password: 'password123',
    bio: 'Computer science student building a MERN Reddit clone.',
    avatar: '',
    role: 'user',
  },
  {
    username: 'sara_dev',
    email: 'sara.dev@example.com',
    password: 'password123',
    bio: 'Full-stack developer, React enthusiast, and moderator.',
    avatar: '',
    role: 'moderator',
  },
  {
    username: 'omar_cs',
    email: 'omar.cs@example.com',
    password: 'password123',
    bio: 'Backend & distributed databases enthusiast.',
    avatar: '',
    role: 'user',
  },
];

const SAMPLE_COMMUNITIES = [
  {
    name: 'webdev',
    title: 'Web Development',
    description:
      'A community dedicated to all things web development: frontend, backend, and MERN stack.',
    creatorUsername: 'sara_dev',
  },
  {
    name: 'javascript',
    title: 'JavaScript',
    description:
      'News, tutorials, and discussions about JavaScript, Node.js, and modern ECMAScript.',
    creatorUsername: 'ahmed_student',
  },
  {
    name: 'reactjs',
    title: 'React.js',
    description:
      'A community for learning and developing web applications using React and React Router.',
    creatorUsername: 'sara_dev',
  },
  {
    name: 'computerscience',
    title: 'Computer Science',
    description:
      'Algorithms, databases, systems design, and university coursework discussions.',
    creatorUsername: 'ahmed_student',
  },
  {
    name: 'campuslife',
    title: 'Campus Life',
    description:
      'Connect with students, study groups, project teammates, and campus events.',
    creatorUsername: 'ahmed_student',
  },
];

const seedDatabase = async () => {
  try {
    await connectDB();

    let createdUsers = 0;
    const usersByUsername = new Map();

    for (const userData of SAMPLE_USERS) {
      let existing = await User.findOne({
        $or: [{ username: userData.username }, { email: userData.email }],
      });

      if (!existing) {
        const hashedPassword = await bcrypt.hash(userData.password, 10);
        existing = await User.create({
          ...userData,
          password: hashedPassword,
        });
        createdUsers += 1;
      }

      usersByUsername.set(existing.username, existing);
    }

    const ahmed = usersByUsername.get('ahmed_student');
    const sara = usersByUsername.get('sara_dev') || ahmed;
    const omar = usersByUsername.get('omar_cs') || ahmed;

    let createdCommunities = 0;
    const communitiesBySlug = new Map();

    for (const communityData of SAMPLE_COMMUNITIES) {
      const slug = communityData.name.trim().toLowerCase();
      const creator = usersByUsername.get(communityData.creatorUsername) || ahmed;

      let community = await Community.findOne({
        $or: [{ slug }, { name: communityData.name }],
      });

      if (!community) {
        community = await Community.create({
          name: communityData.name,
          slug,
          title: communityData.title,
          description: communityData.description,
          creatorId: creator._id,
          membersCount: 1,
        });
        createdCommunities += 1;
      } else {
        // Migrate any legacy community documents lacking slug or creatorId.
        const patch = {};
        if (!community.slug) patch.slug = slug;
        if (!community.creatorId) patch.creatorId = creator._id;
        if (Object.keys(patch).length > 0) {
          await Community.updateOne({ _id: community._id }, { $set: patch });
          community = await Community.findById(community._id);
        }
      }

      // Ensure creator and sample students have real Membership rows synced with membersCount.
      const initialMembers = [creator._id];
      if (ahmed && String(ahmed._id) !== String(creator._id)) {
        initialMembers.push(ahmed._id);
      }
      for (const memberId of initialMembers) {
        await Membership.updateOne(
          { communityId: community._id, userId: memberId },
          { $setOnInsert: { communityId: community._id, userId: memberId } },
          { upsert: true }
        );
      }

      const memberCount = await Membership.countDocuments({ communityId: community._id });
      await Community.updateOne(
        { _id: community._id },
        { $set: { membersCount: memberCount } }
      );

      communitiesBySlug.set(slug, community);
    }

    const webdev = communitiesBySlug.get('webdev');
    const campuslife = communitiesBySlug.get('campuslife');

    let createdPosts = 0;
    if (webdev && (await Post.countDocuments({ communityId: webdev._id, removedAt: null })) === 0) {
      const p1 = await Post.create({
        authorId: omar._id,
        communityId: webdev._id,
        title: 'How do REST APIs & MongoDB Transactions work together?',
        content:
          'Try voting (+1/-1), adding nested replies, or logging in as sara_dev (password123) to test r/webdev moderator controls!',
        score: 12,
      });
      await Post.create({
        authorId: ahmed._id,
        communityId: webdev._id,
        title: 'Example post for testing moderator removal',
        content: 'Log in as u/sara_dev (community creator) to test soft-deleting this post.',
        score: 0,
      });
      createdPosts += 2;

      const c1 = await Comment.create({
        authorId: ahmed._id,
        postId: p1._id,
        parentCommentId: null,
        content: 'GET reads data and PUT/POST updates state safely inside atomic operations.',
      });
      await Comment.create({
        authorId: sara._id,
        postId: p1._id,
        parentCommentId: c1._id,
        content: 'Exactly! Plus the unique (userId, postId) index prevents duplicate votes.',
      });
    }

    if (
      campuslife &&
      (await Post.countDocuments({ communityId: campuslife._id, removedAt: null })) === 0
    ) {
      await Post.create({
        authorId: sara._id,
        communityId: campuslife._id,
        title: 'Study group this week near the Engineering Library',
        content: 'Reply below if you want to review Express middleware and React Router together!',
        score: 5,
      });
      createdPosts += 1;
    }

    console.log(
      `Seed complete: ${createdUsers} users added, ${createdCommunities} communities added, ${createdPosts} posts added.`
    );
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedDatabase();
