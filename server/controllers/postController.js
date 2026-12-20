const postService = require('../services/postService');

const listPosts = async (req, res, next) => {
  try {
    const joinedOnly = req.query.joined === 'true' && Boolean(req.user?._id);
    const data = await postService.listFeedPosts({
      communityId: req.query.communityId || null,
      sort: req.query.sort ?? 'new',
      page: req.query.page ?? 1,
      limit: req.query.limit ?? 10,
      joinedOnly,
      userId: req.user?._id || null,
    });
    return res.status(200).json(data);
  } catch (err) {
    return next(err);
  }
};

const createPost = async (req, res, next) => {
  try {
    const post = await postService.createPost({
      communityId: req.body?.communityId,
      title: req.body?.title,
      content: req.body?.content,
      userId: req.user._id,
    });
    return res.status(201).json({ post });
  } catch (err) {
    return next(err);
  }
};

const getPost = async (req, res, next) => {
  try {
    const post = await postService.getPostById(req.params.id);
    return res.status(200).json({ post });
  } catch (err) {
    return next(err);
  }
};

const updatePost = async (req, res, next) => {
  try {
    const post = await postService.updatePost({
      postId: req.params.id,
      userId: req.user._id,
      title: req.body?.title,
      content: req.body?.content,
    });
    return res.status(200).json({ post });
  } catch (err) {
    return next(err);
  }
};

const deletePost = async (req, res, next) => {
  try {
    const result = await postService.deletePost({
      postId: req.params.id,
      userId: req.user._id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
};

const summarizePost = async (req, res, next) => {
  try {
    const result = await postService.summarizePost(req.params.id);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listPosts,
  createPost,
  getPost,
  updatePost,
  deletePost,
  summarizePost,
};
