const mongoose = require('mongoose');

const communitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Community name is required'],
      trim: true,
      minlength: [2, 'Community name must be at least 2 characters long'],
      maxlength: [50, 'Community name cannot exceed 50 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Community slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    title: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Community title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    icon: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Icon URL cannot exceed 500 characters'],
    },
    banner: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Banner URL cannot exceed 500 characters'],
    },
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator ID is required'],
    },
    membersCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

communitySchema.pre('validate', function autoPopulateSlug(next) {
  if (this.name && !this.slug) {
    this.slug = this.name.trim().toLowerCase();
  }
  next();
});

const Community =
  mongoose.models.Community || mongoose.model('Community', communitySchema);

module.exports = Community;
