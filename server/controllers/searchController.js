const searchService = require('../services/searchService');

const search = async (req, res, next) => {
  try {
    const result = await searchService.searchAll(req.query);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  search,
};
