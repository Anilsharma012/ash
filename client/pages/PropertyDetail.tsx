import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  MessageCircle,
  Phone,
  Share2,
  Heart,
  MapPin,
  Bed,
  Bath,
  Send,
  Square,
  Car,
  Calendar,
  Eye,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Star,
  ThumbsUp,
  Filter,
  ChevronDown,
  User,
  Edit,
  Trash2,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { toast } from "../components/ui/use-toast";
import ChatBot from "../components/ChatBot";
import ApiDiagnostic from "../components/ApiDiagnostic";
import EnquiryModal from "../components/EnquiryModal";

interface Property {
  _id: string;
  slug?: string;
  title: string;
  description: string;
  propertyType: string;
  subCategory: string;
  price: number;
  priceType: "sale" | "rent";
  location: {
    city: string;
    state: string;
    address: string;
    area?: string;
  };
  contactInfo: {
    name: string;
    phone: string;
    whatsappNumber?: string;
    email: string;
  };
  images: string[];
  status: "active" | "inactive" | "sold" | "rented";
  featured: boolean;
  premium: boolean;
  specifications?: {
    bedrooms?: number;
    bathrooms?: number;
    area?: string;
    facing?: string;
    floor?: string;
    totalFloors?: string;
    parking?: boolean;
    furnished?: string;
  };
  amenities?: string[];
  views: number;
  inquiries: number;
  createdAt: string;
}

interface Review {
  _id: string;
  propertyId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  status: "published" | "pending" | "rejected";
  createdAt: string;
  updatedAt: string;
}

interface ReviewSummary {
  averageRating: number;
  totalReviews: number;
  ratingBreakdown: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
}

export default function PropertyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);

  // Reviews state
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary | null>(null);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsSort, setReviewsSort] = useState("new");
  const [reviewsFilter, setReviewsFilter] = useState("all");
  const [hasMoreReviews, setHasMoreReviews] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [newReview, setNewReview] = useState({ rating: 0, comment: "" });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editingReview, setEditingReview] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      fetchProperty();
      trackView();
      fetchReviewSummary();
      fetchReviews();
    }
  }, [id]);

  useEffect(() => {
    if (property?.slug) {
      fetchReviews();
    }
  }, [reviewsSort, reviewsFilter]);

  const fetchProperty = async (retryCount = 0) => {
    try {
      setLoading(true);
      setError(""); // Clear previous errors

      // Validate ObjectId format
      if (!id) {
        setError("Property ID is required");
        setLoading(false);
        return;
      }

      if (id.length !== 24) {
        setError("Invalid property ID format");
        setLoading(false);
        return;
      }

      // Use the global API helper for better error handling and CORS support
      console.log("🔍 Fetching property:", id);
      const apiResponse = await (window as any).api(`properties/${id}`);
      console.log("📦 Property API response:", apiResponse);

      if (apiResponse.ok) {
        const data = apiResponse.json;
        if (data.success) {
          setProperty(data.data);
        } else {
          setError(data.error || "Property not found");
        }
      } else if (apiResponse.status === 404) {
        setError("Property not found");
      } else if (apiResponse.status === 400) {
        setError("Invalid property ID");
      } else {
        const errorData = apiResponse.json;
        setError(errorData.error || "Failed to load property");
      }
    } catch (error: any) {
      console.error("Error fetching property:", error);

      // Provide more specific error messages based on error type
      let errorMessage = "Failed to load property";

      if (
        error.name === "TypeError" &&
        error.message.includes("Failed to fetch")
      ) {
        // Network error - try to retry up to 2 times
        if (retryCount < 2) {
          console.log(`Retrying fetch property... Attempt ${retryCount + 1}`);
          setTimeout(
            () => fetchProperty(retryCount + 1),
            1000 * (retryCount + 1),
          );
          return;
        } else {
          errorMessage =
            "Network error. Please check your internet connection and try again.";
        }
      } else if (error.message.includes("Invalid JSON")) {
        errorMessage = "Server error. Please try again later.";
      } else if (error.message) {
        errorMessage = error.message;
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const trackView = async () => {
    try {
      console.log("📊 Tracking view for property:", id);
      await (window as any).api(`analytics/view/${id}`, {
        method: "POST",
      });
      console.log("✅ View tracked successfully");
    } catch (error) {
      console.error("Error tracking view:", error);
    }
  };

  const handleCall = (phoneNumber: string) => {
    // Track phone click
    (window as any)
      .api(`analytics/phone/${id}`, { method: "POST" })
      .catch(console.error);
    window.open(`tel:${phoneNumber}`, "_self");
  };

  const handleWhatsApp = (phoneNumber: string) => {
    const message = `Hi, I'm interested in your property: ${property?.title}`;
    const url = `https://wa.me/${phoneNumber.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  };

  const handleEnquiry = () => {
    setEnquiryModalOpen(true);
  };

  const handleStartChat = async () => {
    try {
      // Check if user is logged in
      const token = localStorage.getItem("token");
      if (!token) {
        // If not logged in, redirect to login first
        navigate("/login", {
          state: {
            redirectTo: `/property/${id}`,
            message: "Please login to start chat",
          },
        });
        return;
      }

      if (!property?._id) {
        toast({
          title: "Error",
          description: "Property information not available",
          variant: "destructive",
        });
        return;
      }

      // Use global API helper to find or create conversation
      const response = await (window as any).api(
        `/conversations/find-or-create`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: {
            propertyId: property._id,
          },
        },
      );

      if (response.success) {
        // Navigate to conversation page with conversation ID
        navigate(`/conversation/${response.data._id}`);
      } else {
        toast({
          title: "Error",
          description: response.error || "Failed to start chat",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error starting chat:", error);
      toast({
        title: "Error",
        description: "Failed to start chat. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Reviews functions
  const fetchReviewSummary = async () => {
    try {
      if (!id) return;
      const response = await (window as any).api(`reviews/summary/${id}`);
      if (response.ok && response.json.success) {
        setReviewSummary(response.json.data);
      }
    } catch (error) {
      console.error("Error fetching review summary:", error);
    }
  };

  const fetchReviews = async (page = 1, reset = false) => {
    try {
      if (!property?.slug && !id) return;

      setReviewsLoading(true);
      const slug = property?.slug || id;
      const filterParam = reviewsFilter !== "all" ? `&rating=${reviewsFilter}` : "";
      const sortParam = reviewsSort === "high" ? "rating_desc" : reviewsSort === "low" ? "rating_asc" : "newest";

      const response = await (window as any).api(
        `reviews/property/${slug}?page=${page}&limit=10&status=published&sort=${sortParam}${filterParam}`
      );

      if (response.ok && response.json.success) {
        const newReviews = response.json.data.reviews || [];
        if (reset || page === 1) {
          setReviews(newReviews);
        } else {
          setReviews(prev => [...prev, ...newReviews]);
        }
        setHasMoreReviews(newReviews.length === 10);
        setReviewsPage(page);
      }
    } catch (error) {
      console.error("Error fetching reviews:", error);
    } finally {
      setReviewsLoading(false);
    }
  };

  const submitReview = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login", {
        state: {
          redirectTo: `/property/${id}`,
          message: "Please login to submit a review",
        },
      });
      return;
    }

    if (!newReview.rating || !newReview.comment.trim()) {
      toast({
        title: "Error",
        description: "Please provide both rating and comment",
        variant: "destructive",
      });
      return;
    }

    try {
      setSubmittingReview(true);
      console.log("🔍 Submitting review with token:", { hasToken: !!token, tokenLength: token.length });

      const response = await (window as any).api("reviews", {
        method: "POST",
        body: {
          propertyId: property?._id,
          rating: newReview.rating,
          comment: newReview.comment,
        },
      });

      console.log("📝 Review submission response:", response);

      if (response.ok && response.json.success) {
        toast({
          title: "Success",
          description: "Your review has been submitted and is under review",
        });
        setNewReview({ rating: 0, comment: "" });
        setShowReviewForm(false);
        fetchReviewSummary();
        fetchReviews(1, true);
      } else {
        throw new Error(response.json.error || "Failed to submit review");
      }
    } catch (error: any) {
      console.error("❌ Review submission error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to submit review",
        variant: "destructive",
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const updateReview = async (reviewId: string, rating: number, comment: string) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const response = await (window as any).api(`reviews/${reviewId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: { rating, comment },
      });

      if (response.ok && response.json.success) {
        toast({
          title: "Success",
          description: "Review updated successfully",
        });
        setEditingReview(null);
        fetchReviews(1, true);
        fetchReviewSummary();
      } else {
        throw new Error(response.json.error || "Failed to update review");
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update review",
        variant: "destructive",
      });
    }
  };

  const deleteReview = async (reviewId: string) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const response = await (window as any).api(`reviews/${reviewId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok && response.json.success) {
        toast({
          title: "Success",
          description: "Review deleted successfully",
        });
        fetchReviews(1, true);
        fetchReviewSummary();
      } else {
        throw new Error(response.json.error || "Failed to delete review");
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete review",
        variant: "destructive",
      });
    }
  };

  const loadMoreReviews = () => {
    if (!reviewsLoading && hasMoreReviews) {
      fetchReviews(reviewsPage + 1, false);
    }
  };

  const handleSortChange = (sort: string) => {
    setReviewsSort(sort);
    setReviewsPage(1);
  };

  const handleFilterChange = (filter: string) => {
    setReviewsFilter(filter);
    setReviewsPage(1);
  };

  const renderStars = (rating: number, interactive = false, onRatingChange?: (rating: number) => void) => {
    return (
      <div className="flex items-center space-x-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-4 w-4 ${
              star <= rating
                ? "text-yellow-400 fill-current"
                : "text-gray-300"
            } ${interactive ? "cursor-pointer hover:text-yellow-400" : ""}`}
            onClick={interactive && onRatingChange ? () => onRatingChange(star) : undefined}
          />
        ))}
        {!interactive && (
          <span className="ml-2 text-sm text-gray-600">
            {rating > 0 ? rating.toFixed(1) : "No rating"}
          </span>
        )}
      </div>
    );
  };

  const nextImage = () => {
    if (property?.images) {
      setCurrentImageIndex((prev) =>
        prev === property.images.length - 1 ? 0 : prev + 1,
      );
    }
  };

  const prevImage = () => {
    if (property?.images) {
      setCurrentImageIndex((prev) =>
        prev === 0 ? property.images.length - 1 : prev - 1,
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#C70000] border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600">Loading property details...</p>
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-4xl w-full space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Property Not Found
            </h2>
            <p className="text-gray-600 mb-6">{error}</p>
            <Button onClick={() => navigate(-1)} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Go Back
            </Button>
          </div>

          {/* Diagnostic component for debugging */}
          <ApiDiagnostic propertyId={id} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Button
              variant="ghost"
              onClick={() => navigate(-1)}
              className="flex items-center"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div className="flex items-center space-x-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsLiked(!isLiked)}
                className={isLiked ? "text-red-500" : ""}
              >
                <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
              </Button>
              <Button variant="ghost" size="sm">
                <Share2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Image Gallery & Main Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Image Gallery */}
            {property.images.length > 0 && (
              <Card>
                <CardContent className="p-0">
                  <div className="relative aspect-video">
                    <img
                      src={
                        property.coverImageUrl ??
                        property.images?.[currentImageIndex]?.url ??
                        property.images?.[currentImageIndex] ??
                        "/placeholder.png"
                      }
                      alt={property.title}
                      className="w-full h-full object-cover rounded-t-lg"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = "/placeholder.png";
                      }}
                    />
                    {property.images.length > 1 && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="absolute left-2 top-1/2 transform -translate-y-1/2 bg-black/50 text-white hover:bg-black/70"
                          onClick={prevImage}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-black/50 text-white hover:bg-black/70"
                          onClick={nextImage}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-black/50 text-white px-3 py-1 rounded-full text-sm">
                          {currentImageIndex + 1} / {property.images.length}
                        </div>
                      </>
                    )}
                    {property.featured && (
                      <Badge className="absolute top-4 left-4 bg-orange-500 text-white">
                        Featured
                      </Badge>
                    )}
                    {property.premium && (
                      <Badge className="absolute top-4 right-4 bg-purple-500 text-white">
                        Premium
                      </Badge>
                    )}
                  </div>
                  {property.images.length > 1 && (
                    <div className="flex gap-2 p-4 overflow-x-auto">
                      {property.images.map((image, index) => (
                        <img
                          key={index}
                          src={
                            typeof image === "string"
                              ? image
                              : (image?.url ?? "/placeholder.png")
                          }
                          alt={`${property.title} ${index + 1}`}
                          className={`w-20 h-16 object-cover rounded cursor-pointer border-2 ${
                            index === currentImageIndex
                              ? "border-[#C70000]"
                              : "border-transparent"
                          }`}
                          onClick={() => setCurrentImageIndex(index)}
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src = "/placeholder.png";
                          }}
                        />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Property Details */}
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-2xl text-gray-900">
                      {property.title}
                    </CardTitle>
                    <div className="flex items-center text-gray-600 mt-2">
                      <MapPin className="h-4 w-4 mr-1" />
                      <span>
                        {property.location.area}, {property.location.city}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-bold text-[#C70000]">
                      ₹{property.price.toLocaleString()}
                      {property.priceType === "rent" && (
                        <span className="text-lg">/month</span>
                      )}
                    </div>
                    <div className="text-sm text-gray-600 capitalize">
                      For {property.priceType}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Property Specifications */}
                {property.specifications && (
                  <div>
                    <h3 className="font-semibold mb-3">Property Details</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {property.specifications.bedrooms && (
                        <div className="flex items-center space-x-2">
                          <Bed className="h-4 w-4 text-gray-500" />
                          <span className="text-sm">
                            {property.specifications.bedrooms} Bedrooms
                          </span>
                        </div>
                      )}
                      {property.specifications.bathrooms && (
                        <div className="flex items-center space-x-2">
                          <Bath className="h-4 w-4 text-gray-500" />
                          <span className="text-sm">
                            {property.specifications.bathrooms} Bathrooms
                          </span>
                        </div>
                      )}
                      {property.specifications.area && (
                        <div className="flex items-center space-x-2">
                          <Square className="h-4 w-4 text-gray-500" />
                          <span className="text-sm">
                            {property.specifications.area}
                          </span>
                        </div>
                      )}
                      {property.specifications.parking && (
                        <div className="flex items-center space-x-2">
                          <Car className="h-4 w-4 text-gray-500" />
                          <span className="text-sm">Parking</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Description */}
                <div>
                  <h3 className="font-semibold mb-3">Description</h3>
                  <p className="text-gray-700 whitespace-pre-line">
                    {property.description}
                  </p>
                </div>

                {/* Property Reviews */}
                <div id="reviews" className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-xl">Property Reviews</h3>
                    {localStorage.getItem("token") ? (
                      <Button
                        onClick={() => setShowReviewForm(!showReviewForm)}
                        className="bg-[#C70000] hover:bg-[#A60000] text-white"
                      >
                        Write a Review
                      </Button>
                    ) : (
                      <Button
                        onClick={() => navigate("/login", {
                          state: {
                            redirectTo: `/property/${id}`,
                            message: "Please login to write a review",
                          },
                        })}
                        variant="outline"
                        className="border-[#C70000] text-[#C70000]"
                      >
                        Login to Review
                      </Button>
                    )}
                  </div>

                  {/* Review Summary */}
                  {reviewSummary && (
                    <div className="bg-gray-50 rounded-lg p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="text-center">
                          <div className="text-4xl font-bold text-[#C70000]">
                            {reviewSummary.averageRating.toFixed(1)}
                          </div>
                          {renderStars(reviewSummary.averageRating)}
                          <p className="text-sm text-gray-600 mt-2">
                            Based on {reviewSummary.totalReviews} reviews
                          </p>
                        </div>
                        <div className="space-y-2">
                          {[5, 4, 3, 2, 1].map((rating) => (
                            <div key={rating} className="flex items-center space-x-3">
                              <div className="flex items-center space-x-1 w-12">
                                <span className="text-sm">{rating}</span>
                                <Star className="h-3 w-3 text-yellow-400 fill-current" />
                              </div>
                              <div className="flex-1 bg-gray-200 rounded-full h-2">
                                <div
                                  className="bg-[#C70000] h-2 rounded-full"
                                  style={{
                                    width: `${
                                      reviewSummary.totalReviews > 0
                                        ? (reviewSummary.ratingBreakdown[rating as keyof typeof reviewSummary.ratingBreakdown] / reviewSummary.totalReviews) * 100
                                        : 0
                                    }%`,
                                  }}
                                ></div>
                              </div>
                              <span className="text-sm text-gray-600 w-8">
                                {reviewSummary.ratingBreakdown[rating as keyof typeof reviewSummary.ratingBreakdown]}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Review Form */}
                  {showReviewForm && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Write Your Review</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium mb-2">
                            Rating
                          </label>
                          {renderStars(newReview.rating, true, (rating) =>
                            setNewReview(prev => ({ ...prev, rating }))
                          )}
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-2">
                            Comment
                          </label>
                          <Textarea
                            value={newReview.comment}
                            onChange={(e) =>
                              setNewReview(prev => ({ ...prev, comment: e.target.value }))
                            }
                            placeholder="Share your experience with this property..."
                            rows={4}
                          />
                        </div>
                        <div className="flex space-x-3">
                          <Button
                            onClick={submitReview}
                            disabled={submittingReview || !newReview.rating || !newReview.comment.trim()}
                            className="bg-[#C70000] hover:bg-[#A60000] text-white"
                          >
                            {submittingReview ? "Submitting..." : "Submit Review"}
                          </Button>
                          <Button
                            onClick={() => {
                              setShowReviewForm(false);
                              setNewReview({ rating: 0, comment: "" });
                            }}
                            variant="outline"
                          >
                            Cancel
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Filters and Sort */}
                  {reviews.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
                      <div className="flex items-center space-x-4">
                        <Select value={reviewsSort} onValueChange={handleSortChange}>
                          <SelectTrigger className="w-32">
                            <SelectValue placeholder="Sort by" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="new">Newest</SelectItem>
                            <SelectItem value="high">High Rating</SelectItem>
                            <SelectItem value="low">Low Rating</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select value={reviewsFilter} onValueChange={handleFilterChange}>
                          <SelectTrigger className="w-32">
                            <SelectValue placeholder="Filter" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Ratings</SelectItem>
                            <SelectItem value="5">5 Stars</SelectItem>
                            <SelectItem value="4">4 Stars</SelectItem>
                            <SelectItem value="3">3 Stars</SelectItem>
                            <SelectItem value="2">2 Stars</SelectItem>
                            <SelectItem value="1">1 Star</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}

                  {/* Reviews List */}
                  <div className="space-y-4">
                    {reviews.length === 0 && !reviewsLoading ? (
                      <div className="text-center py-8">
                        <Star className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                        <p className="text-gray-500">No reviews yet</p>
                        {localStorage.getItem("token") ? (
                          <p className="text-sm text-gray-400 mt-2">
                            Be the first to review this property
                          </p>
                        ) : (
                          <p className="text-sm text-gray-400 mt-2">
                            Login to write the first review
                          </p>
                        )}
                      </div>
                    ) : (
                      reviews.map((review) => (
                        <ReviewItem
                          key={review._id}
                          review={review}
                          isEditing={editingReview === review._id}
                          onEdit={(rating, comment) => updateReview(review._id, rating, comment)}
                          onDelete={() => deleteReview(review._id)}
                          onStartEdit={() => setEditingReview(review._id)}
                          onCancelEdit={() => setEditingReview(null)}
                          renderStars={renderStars}
                        />
                      ))
                    )}

                    {reviewsLoading && (
                      <div className="text-center py-4">
                        <div className="animate-spin w-6 h-6 border-2 border-[#C70000] border-t-transparent rounded-full mx-auto mb-2"></div>
                        <p className="text-gray-600">Loading reviews...</p>
                      </div>
                    )}

                    {hasMoreReviews && !reviewsLoading && reviews.length > 0 && (
                      <div className="text-center">
                        <Button
                          onClick={loadMoreReviews}
                          variant="outline"
                          className="border-[#C70000] text-[#C70000]"
                        >
                          Load More Reviews
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Amenities */}
                {property.amenities && property.amenities.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-3">Amenities</h3>
                    <div className="flex flex-wrap gap-2">
                      {property.amenities.map((amenity, index) => (
                        <Badge
                          key={index}
                          variant="outline"
                          className="bg-gray-50"
                        >
                          {amenity}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Property Stats */}
                <div className="flex items-center space-x-6 text-sm text-gray-600">
                  <div className="flex items-center space-x-1">
                    <Eye className="h-4 w-4" />
                    <span>{property.views} views</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Calendar className="h-4 w-4" />
                    <span>
                      Listed {new Date(property.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Contact & Action Buttons */}
          <div className="space-y-6">
            {/* Contact Information */}
            <Card>
              <CardHeader>
                <CardTitle>Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="font-medium">{property.contactInfo.name}</p>
                  <p className="text-sm text-gray-600">
                    {property.contactInfo.email}
                  </p>
                </div>

                {/* Action Buttons */}
                {/* Desktop Contact Actions */}
                <div className="space-y-3 hidden md:block">
                  <Button
                    className="w-full bg-[#C70000] hover:bg-[#A60000] text-white flex items-center justify-center space-x-2 py-3"
                    onClick={handleEnquiry}
                    data-testid="enquiry-btn"
                  >
                    <Send className="h-4 w-4" />
                    <span>Enquiry Now</span>
                  </Button>

                  <Button
                    variant="outline"
                    className="w-full border-[#C70000] text-[#C70000] hover:bg-[#C70000] hover:text-white flex items-center justify-center space-x-2 py-3"
                    onClick={() => handleCall(property.contactInfo.phone)}
                  >
                    <Phone className="h-4 w-4" />
                    <span>Call Now</span>
                  </Button>

                  <Button
                    className="w-full bg-green-500 hover:bg-green-600 text-white flex items-center justify-center space-x-2 py-3"
                    onClick={() =>
                      handleWhatsApp(
                        property.contactInfo.whatsappNumber ||
                          property.contactInfo.phone,
                      )
                    }
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.309" />
                    </svg>
                    <span>WhatsApp</span>
                  </Button>
                </div>

                {/* Mobile Contact Actions - Grid Layout */}
                <div className="grid grid-cols-3 gap-2 md:hidden">
                  <Button
                    className="bg-[#C70000] hover:bg-[#A60000] text-white flex flex-col items-center justify-center space-y-1 py-4"
                    onClick={handleEnquiry}
                    data-testid="enquiry-btn"
                  >
                    <Send className="h-5 w-5" />
                    <span className="text-xs">Enquiry</span>
                  </Button>

                  <Button
                    variant="outline"
                    className="border-[#C70000] text-[#C70000] hover:bg-[#C70000] hover:text-white flex flex-col items-center justify-center space-y-1 py-4"
                    onClick={() => handleCall(property.contactInfo.phone)}
                  >
                    <Phone className="h-5 w-5" />
                    <span className="text-xs">Call</span>
                  </Button>

                  <Button
                    className="bg-green-500 hover:bg-green-600 text-white flex flex-col items-center justify-center space-y-1 py-4"
                    onClick={() =>
                      handleWhatsApp(
                        property.contactInfo.whatsappNumber ||
                          property.contactInfo.phone,
                      )
                    }
                  >
                    <svg
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.309" />
                    </svg>
                    <span className="text-xs">WhatsApp</span>
                  </Button>
                </div>

                <div className="pt-4 border-t">
                  <p className="text-xs text-gray-500 text-center">
                    Contact details are verified by our team
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Location */}
            <Card>
              <CardHeader>
                <CardTitle>Location</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <p className="text-sm">
                    <span className="font-medium">Address:</span>{" "}
                    {property.location.address}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium">Area:</span>{" "}
                    {property.location.area}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium">City:</span>{" "}
                    {property.location.city}, {property.location.state}
                  </p>
                </div>
                <div className="mt-4 h-48 bg-gray-200 rounded-lg flex items-center justify-center">
                  <p className="text-gray-500">Map view (Coming soon)</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* ChatBot Integration */}
      {property && (
        <ChatBot
          propertyId={property._id}
          sellerId={property.userId}
          sellerName={property.contactInfo.name}
          propertyTitle={property.title}
          propertyPrice={property.price}
          propertyImage={property.images[0]}
          propertyLocation={property.location.address}
          position="bottom-right"
          theme="red"
          enableHumanHandoff={true}
        />
      )}

      {/* Enquiry Modal */}
      {property && (
        <EnquiryModal
          isOpen={enquiryModalOpen}
          onClose={() => setEnquiryModalOpen(false)}
          propertyId={property._id}
          propertyTitle={property.title}
          ownerName={property.contactInfo.name}
        />
      )}
    </div>
  );
}

// ReviewItem Component
interface ReviewItemProps {
  review: Review;
  isEditing: boolean;
  onEdit: (rating: number, comment: string) => void;
  onDelete: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  renderStars: (rating: number, interactive?: boolean, onRatingChange?: (rating: number) => void) => JSX.Element;
}

function ReviewItem({
  review,
  isEditing,
  onEdit,
  onDelete,
  onStartEdit,
  onCancelEdit,
  renderStars,
}: ReviewItemProps) {
  const [editRating, setEditRating] = useState(review.rating);
  const [editComment, setEditComment] = useState(review.comment);
  const [currentUser, setCurrentUser] = useState<string | null>(null);

  useEffect(() => {
    // Get current user info from token or user context
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setCurrentUser(payload.userId || payload.id);
      } catch (error) {
        console.error("Error parsing token:", error);
      }
    }
  }, []);

  const handleSaveEdit = () => {
    if (editRating > 0 && editComment.trim()) {
      onEdit(editRating, editComment);
    }
  };

  const isOwner = currentUser === review.userId;

  if (isEditing) {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <User className="h-8 w-8 text-gray-400" />
              <div>
                <p className="font-medium">{review.userName}</p>
                <p className="text-sm text-gray-500">Editing review</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Rating</label>
              {renderStars(editRating, true, setEditRating)}
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Comment</label>
              <Textarea
                value={editComment}
                onChange={(e) => setEditComment(e.target.value)}
                rows={3}
              />
            </div>
            <div className="flex space-x-2">
              <Button
                onClick={handleSaveEdit}
                disabled={!editRating || !editComment.trim()}
                size="sm"
                className="bg-[#C70000] hover:bg-[#A60000] text-white"
              >
                Save
              </Button>
              <Button onClick={onCancelEdit} variant="outline" size="sm">
                Cancel
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-3">
              <User className="h-8 w-8 text-gray-400" />
              <div>
                <p className="font-medium">{review.userName}</p>
                <p className="text-sm text-gray-500">
                  {new Date(review.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="mb-3">
              {renderStars(review.rating)}
            </div>
            <p className="text-gray-700 whitespace-pre-line">
              {review.comment}
            </p>
          </div>
          {isOwner && (
            <div className="flex space-x-2 ml-4">
              <Button
                onClick={onStartEdit}
                size="sm"
                variant="outline"
                className="p-2"
              >
                <Edit className="h-3 w-3" />
              </Button>
              <Button
                onClick={onDelete}
                size="sm"
                variant="outline"
                className="p-2 text-red-600 hover:text-red-700"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
